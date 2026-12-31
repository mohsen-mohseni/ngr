"""Mentor workspace: assigned orders and students only (admins may use it too)."""

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel
from sqlalchemy import Select, func, select

from app.core.db import utcnow
from app.core.deps import DB, MentorUser
from app.core.enums import OrderItemStatus, OrderStatus, SessionStatus
from app.core.errors import AppError, not_found
from app.modules.applications.schemas import ApplicationOut
from app.modules.applications.service import list_for_user, to_out
from app.modules.audit.service import record
from app.modules.auth.models import User
from app.modules.auth.schemas import UserOut
from app.modules.messaging.service import post_message, total_unread
from app.modules.orders import service
from app.modules.orders.access import is_assigned_mentor, require_mentor_of
from app.modules.orders.models import Order, OrderItem
from app.modules.orders.schemas import DeliverIn, MentorItemPatch, OrderOut
from app.modules.profiles.schemas import EducationOut, ProfileOut, TestScoreOut
from app.modules.profiles.service import student_snapshot
from app.modules.sessions.models import MentoringSession
from app.modules.sessions.schemas import SessionOut, session_out

router = APIRouter(prefix="/mentor", tags=["mentor"])


class MentorDashboard(BaseModel):
    active_orders: int
    items_in_progress: int
    items_delivered_awaiting_confirmation: int
    upcoming_sessions: list[SessionOut]
    unread_messages: int


class MentorStudentRow(BaseModel):
    id: int
    full_name: str
    email: str
    active_orders: int


class MentorStudentDetail(BaseModel):
    user: UserOut
    profile: ProfileOut
    educations: list[EducationOut]
    test_scores: list[TestScoreOut]
    applications: list[ApplicationOut]


def _assigned_orders(user: User) -> Select[tuple[Order]]:
    return select(Order).where(Order.mentor_id == user.id, Order.status == OrderStatus.PAID)


@router.get("/dashboard", response_model=MentorDashboard)
def dashboard(db: DB, user: MentorUser) -> MentorDashboard:
    order_ids = list(db.scalars(_assigned_orders(user).with_only_columns(Order.id)))

    def item_count(status: OrderItemStatus) -> int:
        if not order_ids:
            return 0
        return db.scalar(select(func.count()).where(OrderItem.order_id.in_(order_ids), OrderItem.status == status)) or 0

    sessions = db.scalars(
        select(MentoringSession)
        .where(
            MentoringSession.mentor_id == user.id,
            MentoringSession.status == SessionStatus.SCHEDULED,
            MentoringSession.scheduled_at >= utcnow(),
        )
        .order_by(MentoringSession.scheduled_at)
        .limit(10)
    )
    return MentorDashboard(
        active_orders=len(order_ids),
        items_in_progress=item_count(OrderItemStatus.IN_PROGRESS),
        items_delivered_awaiting_confirmation=item_count(OrderItemStatus.DELIVERED),
        upcoming_sessions=[session_out(s, user) for s in sessions],
        unread_messages=total_unread(db, user.id, order_ids),
    )


@router.get("/orders", response_model=list[OrderOut])
def list_orders(db: DB, user: MentorUser, item_status: OrderItemStatus | None = None) -> list[OrderOut]:
    stmt = _assigned_orders(user).order_by(Order.paid_at.desc())
    if item_status:
        stmt = stmt.where(Order.items.any(OrderItem.status == item_status))
    return service.orders_out(db, user, list(db.scalars(stmt)))


@router.get("/students", response_model=list[MentorStudentRow])
def list_students(db: DB, user: MentorUser) -> list[MentorStudentRow]:
    rows = db.execute(
        select(User.id, User.full_name, User.email, func.count(Order.id))
        .join(Order, Order.student_id == User.id)
        .where(Order.mentor_id == user.id, Order.status == OrderStatus.PAID)
        .group_by(User.id, User.full_name, User.email)
        .order_by(User.full_name)
    )
    return [MentorStudentRow(id=r[0], full_name=r[1], email=r[2], active_orders=r[3]) for r in rows]


@router.get("/students/{student_id}", response_model=MentorStudentDetail)
def get_student(student_id: int, db: DB, user: MentorUser) -> MentorStudentDetail:
    student = db.get(User, student_id)
    if student is None or not (user.is_admin or is_assigned_mentor(db, user.id, student_id)):
        raise not_found()
    profile, educations, scores = student_snapshot(db, student_id)
    return MentorStudentDetail(
        user=UserOut.model_validate(student),
        profile=profile,
        educations=educations,
        test_scores=scores,
        applications=[to_out(a) for a in list_for_user(db, student_id)],
    )


def _mentor_item(db: DB, user: User, item_id: int) -> OrderItem:
    item = db.get(OrderItem, item_id)
    if item is None:
        raise not_found()
    require_mentor_of(user, item.order)
    return item


@router.patch("/order-items/{item_id}", response_model=OrderOut)
def update_item(item_id: int, data: MentorItemPatch, db: DB, user: MentorUser, request: Request) -> OrderOut:
    item = _mentor_item(db, user, item_id)
    allowed = {OrderItemStatus.NOT_STARTED, OrderItemStatus.IN_PROGRESS}
    if data.status not in allowed or item.status not in allowed or item.order.status != OrderStatus.PAID:
        raise AppError("invalid_state", 409)
    item.status = data.status
    record(db, user, "order_item.status", "order_item", item.id, {"status": data.status}, request)
    db.commit()
    return service.order_out(item.order)


@router.post("/order-items/{item_id}/deliver", response_model=OrderOut)
def deliver_item(
    item_id: int, data: DeliverIn, db: DB, user: MentorUser, request: Request, background: BackgroundTasks
) -> OrderOut:
    item = _mentor_item(db, user, item_id)
    service.deliver_item(db, item, background)
    if data.note or data.document_ids:
        prefix = f"[{item.title_fa}] " if user.locale == "fa" else f"[{item.title_en}] "
        post_message(db, item.order_id, user, prefix + (data.note or ""), data.document_ids)
    record(
        db,
        user,
        "order_item.deliver",
        "order_item",
        item.id,
        {"revisions_used": item.revisions_used, "documents": data.document_ids},
        request,
    )
    db.commit()
    return service.order_out(item.order)
