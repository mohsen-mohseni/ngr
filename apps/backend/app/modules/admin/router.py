from datetime import date, datetime, time, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.deps import DB, AdminUser
from app.core.enums import (
    DeletionRequestStatus,
    LeadStatus,
    OrderStatus,
    PaymentStatus,
    Role,
    ServiceRequestStatus,
)
from app.core.errors import AppError, field_error, not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Money, ORMModel, Page, PageParams, TrimmedStr, UTCDateTime
from app.core.security import hash_password
from app.modules.academic.models import Position, Professor, Program
from app.modules.audit.models import AuditLog
from app.modules.audit.service import record
from app.modules.auth import service as auth_service
from app.modules.auth.models import DeletionRequest, User, UserRole
from app.modules.auth.schemas import UserOut
from app.modules.leads.models import Lead
from app.modules.orders.models import Order, OrderItem, ServiceRequest
from app.modules.payments.models import Payment

router = APIRouter(prefix="/admin", tags=["admin"])


# ---------------------------------------------------------------- users


class AdminUserOut(UserOut):
    last_login_at: UTCDateTime | None
    anonymized_at: UTCDateTime | None


class AdminUserCreate(BaseModel):
    email: EmailStr
    full_name: TrimmedStr = Field(min_length=2, max_length=200)
    password: str = Field(min_length=8, max_length=72)
    roles: list[Role] = Field(min_length=1)


class AdminUserPatch(BaseModel):
    full_name: TrimmedStr | None = Field(None, min_length=2, max_length=200)
    phone: TrimmedStr | None = Field(None, max_length=32)
    roles: list[Role] | None = Field(None, min_length=1)
    is_active: bool | None = None


def _active_admin_count(db: Session) -> int:
    return (
        db.scalar(
            select(func.count())
            .select_from(User)
            .join(UserRole)
            .where(UserRole.role == Role.ADMIN, User.is_active.is_(True))
        )
        or 0
    )


def _guard_last_admin(db: Session, target: User, removes_admin: bool) -> None:
    if removes_admin and target.is_admin and target.is_active and _active_admin_count(db) <= 1:
        raise AppError("conflict", 409, [{"field": "roles", "code": "last_admin", "message": "last_admin"}])


@router.get("/users", response_model=Page[AdminUserOut])
def list_users(
    db: DB, _: AdminUser, q: str | None = None, role: Role | None = None, params: PageParams = Depends(page_params)
) -> Page[AdminUserOut]:
    stmt = select(User).order_by(User.id.desc())
    if role:
        stmt = stmt.where(User.role_links.any(UserRole.role == role))
    if q:
        stmt = stmt.where(or_(User.email.ilike(f"%{q}%"), User.full_name.ilike(f"%{q}%")))
    return paginate(db, stmt, params, AdminUserOut.model_validate)


@router.get("/users/{user_id}", response_model=AdminUserOut)
def get_user(user_id: int, db: DB, _: AdminUser) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise not_found()
    return user


@router.post("/users", response_model=AdminUserOut, status_code=201)
def create_user(data: AdminUserCreate, db: DB, admin: AdminUser, request: Request) -> User:
    if auth_service.get_by_email(db, data.email) is not None:
        raise field_error("email", "email_taken", 409)
    user = User(
        email=auth_service.normalize_email(data.email),
        full_name=data.full_name,
        password_hash=hash_password(data.password),
        email_verified_at=utcnow(),  # created by an admin for a known person
    )
    user.set_roles(data.roles)
    db.add(user)
    db.flush()
    record(db, admin, "user.create", "user", user.id, {"email": user.email, "roles": data.roles}, request)
    db.commit()
    return user


@router.patch("/users/{user_id}", response_model=AdminUserOut)
def update_user(user_id: int, data: AdminUserPatch, db: DB, admin: AdminUser, request: Request) -> User:
    user = db.get(User, user_id)
    if user is None or user.anonymized_at is not None:
        raise not_found()
    if data.roles is not None:
        _guard_last_admin(db, user, removes_admin=Role.ADMIN not in data.roles)
        user.set_roles(data.roles)
    if data.is_active is not None:
        _guard_last_admin(db, user, removes_admin=not data.is_active)
        user.is_active = data.is_active
        if not data.is_active:
            auth_service.revoke_all_refresh_tokens(db, user.id)
    if data.full_name is not None:
        user.full_name = data.full_name
    if "phone" in data.model_fields_set:
        user.phone = data.phone
    record(db, admin, "user.update", "user", user.id, data.model_dump(mode="json", exclude_unset=True), request)
    db.commit()
    return user


@router.post("/users/{user_id}/anonymize", response_model=AdminUserOut)
def anonymize_user(user_id: int, db: DB, admin: AdminUser, request: Request) -> User:
    user = db.get(User, user_id)
    if user is None or user.anonymized_at is not None:
        raise not_found()
    _guard_last_admin(db, user, removes_admin=True)
    auth_service.anonymize_user(db, user)
    record(db, admin, "user.anonymize", "user", user.id, None, request)
    db.commit()
    return user


# ---------------------------------------------------------------- deletion requests


class DeletionRequestOut(ORMModel):
    id: int
    user_id: int
    user_email: str
    user_full_name: str
    reason: str | None
    status: str
    created_at: UTCDateTime
    completed_at: UTCDateTime | None


@router.get("/deletion-requests", response_model=list[DeletionRequestOut])
def list_deletion_requests(db: DB, _: AdminUser) -> list[DeletionRequestOut]:
    rows = db.scalars(select(DeletionRequest).order_by(DeletionRequest.id.desc()).limit(500))
    return [
        DeletionRequestOut(
            id=r.id,
            user_id=r.user_id,
            user_email=r.user.email,
            user_full_name=r.user.full_name,
            reason=r.reason,
            status=r.status,
            created_at=r.created_at,
            completed_at=r.completed_at,
        )
        for r in rows
    ]


class DeletionRejectIn(BaseModel):
    reason: str | None = Field(None, max_length=2000)


@router.post("/deletion-requests/{request_id}/reject", status_code=204)
def reject_deletion_request(
    request_id: int, data: DeletionRejectIn, db: DB, admin: AdminUser, request: Request
) -> None:
    deletion = db.get(DeletionRequest, request_id)
    if deletion is None:
        raise not_found()
    if deletion.status != DeletionRequestStatus.PENDING:
        raise AppError("invalid_state", 409)
    deletion.status = DeletionRequestStatus.REJECTED
    deletion.completed_at = utcnow()
    record(db, admin, "deletion_request.reject", "deletion_request", request_id, {"reason": data.reason}, request)
    db.commit()


# ---------------------------------------------------------------- audit log


class AuditLogOut(ORMModel):
    id: int
    actor_id: int | None
    actor_name: str | None = None
    action: str
    entity_type: str
    entity_id: str | None
    data: dict[str, Any] | None
    ip: str | None
    created_at: UTCDateTime


@router.get("/audit-logs", response_model=Page[AuditLogOut])
def list_audit_logs(
    db: DB,
    _: AdminUser,
    actor_id: int | None = None,
    entity_type: str | None = None,
    action: str | None = None,
    params: PageParams = Depends(page_params),
) -> Page[AuditLogOut]:
    stmt = select(AuditLog).order_by(AuditLog.id.desc())
    if actor_id:
        stmt = stmt.where(AuditLog.actor_id == actor_id)
    if entity_type:
        stmt = stmt.where(AuditLog.entity_type == entity_type)
    if action:
        stmt = stmt.where(AuditLog.action == action)
    return paginate(
        db,
        stmt,
        params,
        lambda log: AuditLogOut.model_validate(log).model_copy(
            update={"actor_name": log.actor.full_name if log.actor else None}
        ),
    )


# ---------------------------------------------------------------- stats


class TopEntry(BaseModel):
    id: int
    name: str
    count: int


class Stats(BaseModel):
    users_total: int
    students_total: int
    new_users: int
    orders_paid: int
    revenue: list[Money]
    leads_new: int
    requests_open: int
    payments_pending: int
    conversion_rate: float
    top_professors: list[TopEntry]
    top_positions: list[TopEntry]
    top_programs: list[TopEntry]
    top_services: list[TopEntry]


@router.get("/stats", response_model=Stats)
def stats(db: DB, _: AdminUser, from_: date | None = Query(None, alias="from"), to: date | None = None) -> Stats:
    start = datetime.combine(from_, time.min) if from_ else utcnow() - timedelta(days=30)
    end = datetime.combine(to, time.max) if to else utcnow()

    def count(stmt: Any) -> int:
        return db.scalar(stmt) or 0

    students_q = select(func.count()).select_from(UserRole).where(UserRole.role == Role.STUDENT)
    new_users = count(select(func.count()).select_from(User).where(User.created_at.between(start, end)))
    paid_in_range = (Order.status == OrderStatus.PAID, Order.paid_at.between(start, end))
    buyers = count(select(func.count(func.distinct(Order.student_id))).where(*paid_in_range))
    revenue_rows = db.execute(
        select(Payment.currency, func.sum(Payment.amount))
        .where(Payment.status == PaymentStatus.SUCCEEDED, Payment.verified_at.between(start, end))
        .group_by(Payment.currency)
    )

    def top(model: Any, label: Any) -> list[TopEntry]:
        rows = db.execute(
            select(model.id, label, model.view_count)
            .where(model.view_count > 0)
            .order_by(model.view_count.desc())
            .limit(5)
        )
        return [TopEntry(id=r[0], name=r[1], count=r[2]) for r in rows]

    service_rows = db.execute(
        select(OrderItem.service_id, OrderItem.title_en, func.count())
        .join(Order)
        .where(*paid_in_range)
        .group_by(OrderItem.service_id, OrderItem.title_en)
        .order_by(func.count().desc())
        .limit(5)
    )
    return Stats(
        users_total=count(select(func.count()).select_from(User).where(User.anonymized_at.is_(None))),
        students_total=count(students_q),
        new_users=new_users,
        orders_paid=count(select(func.count()).where(*paid_in_range)),
        revenue=[Money(amount=int(total or 0), currency=cur) for cur, total in revenue_rows],
        leads_new=count(select(func.count()).select_from(Lead).where(Lead.status == LeadStatus.NEW)),
        requests_open=count(
            select(func.count())
            .select_from(ServiceRequest)
            .where(ServiceRequest.status == ServiceRequestStatus.SUBMITTED)
        ),
        payments_pending=count(
            select(func.count()).select_from(Payment).where(Payment.status == PaymentStatus.PENDING_VERIFICATION)
        ),
        # Approximation for an MVP: distinct buyers in the period / registrations in the period.
        conversion_rate=round(buyers / new_users, 4) if new_users else 0.0,
        top_professors=top(Professor, Professor.full_name),
        top_positions=top(Position, Position.title),
        top_programs=top(Program, Program.name),
        top_services=[TopEntry(id=r[0], name=r[1], count=r[2]) for r in service_rows],
    )
