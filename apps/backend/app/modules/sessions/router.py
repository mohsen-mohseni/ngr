from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.deps import DB, CurrentUser, MentorUser
from app.core.enums import OrderStatus, SessionStatus
from app.core.errors import AppError, field_error, not_found
from app.modules.audit.service import record
from app.modules.notifications import service as notifications
from app.modules.orders.access import require_mentor_of
from app.modules.orders.models import Order, OrderItem
from app.modules.sessions.models import MentoringSession
from app.modules.sessions.schemas import SessionCreateIn, SessionOut, SessionPatchIn, session_out

router = APIRouter(tags=["sessions"])


def format_when(moment: datetime, locale: str) -> str:
    # Emails/notifications state UTC explicitly; the UI shows sessions in the viewer's local time zone.
    return f"{moment:%Y-%m-%d %H:%M} UTC" if locale == "en" else f"{moment:%Y-%m-%d %H:%M} (UTC)"


def _notify_student(db: Session, session: MentoringSession, type_: str, background: BackgroundTasks | None) -> None:
    student = session.student
    notifications.notify(
        db,
        student,
        type_,
        {"title": session.title, "when": format_when(session.scheduled_at, student.locale)},
        link=f"/dashboard/orders/{session.order_id}",
        background=background,
    )


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(db: DB, user: CurrentUser, upcoming: bool = False) -> list[SessionOut]:
    stmt = select(MentoringSession).where(
        or_(MentoringSession.student_id == user.id, MentoringSession.mentor_id == user.id)
    )
    if upcoming:
        stmt = stmt.where(
            MentoringSession.scheduled_at >= utcnow(), MentoringSession.status == SessionStatus.SCHEDULED
        ).order_by(MentoringSession.scheduled_at)
    else:
        stmt = stmt.order_by(MentoringSession.scheduled_at.desc())
    return [session_out(s, user) for s in db.scalars(stmt.limit(200))]


@router.post("/mentor/sessions", response_model=SessionOut, status_code=201)
def create_session(
    data: SessionCreateIn, db: DB, user: MentorUser, request: Request, background: BackgroundTasks
) -> SessionOut:
    order = db.get(Order, data.order_id)
    if order is None:
        raise not_found()
    require_mentor_of(user, order)
    if order.status != OrderStatus.PAID or order.mentor_id is None:
        raise AppError("invalid_state", 409)
    if data.order_item_id is not None:
        item = db.get(OrderItem, data.order_item_id)
        if item is None or item.order_id != order.id:
            raise field_error("order_item_id", "not_found")
    session = MentoringSession(
        order_id=order.id,
        order_item_id=data.order_item_id,
        student_id=order.student_id,
        mentor_id=order.mentor_id,
        title=data.title,
        scheduled_at=data.scheduled_at,
        duration_minutes=data.duration_minutes,
        meeting_url=str(data.meeting_url) if data.meeting_url else None,
    )
    db.add(session)
    db.flush()
    db.refresh(session)
    _notify_student(db, session, "session_scheduled", background)
    record(db, user, "session.create", "session", session.id, {"order_id": order.id}, request)
    db.commit()
    return session_out(session, user)


@router.patch("/mentor/sessions/{session_id}", response_model=SessionOut)
def update_session(
    session_id: int, data: SessionPatchIn, db: DB, user: MentorUser, request: Request, background: BackgroundTasks
) -> SessionOut:
    session = db.get(MentoringSession, session_id)
    if session is None:
        raise not_found()
    if not (user.is_admin or session.mentor_id == user.id):
        raise not_found()

    changes = data.model_dump(exclude_unset=True)
    if "meeting_url" in changes:
        changes["meeting_url"] = str(changes["meeting_url"]) if changes["meeting_url"] else None
    notify = any(k in changes for k in ("scheduled_at", "meeting_url")) or (
        changes.get("status") == SessionStatus.CANCELLED
    )
    for key, value in changes.items():
        if key in ("title", "scheduled_at", "duration_minutes", "status") and value is None:
            continue
        setattr(session, key, value)
    if "scheduled_at" in changes:
        session.reminder_sent_at = None  # re-arm the reminder for the new time
    if notify:
        _notify_student(db, session, "session_updated", background)
    record(db, user, "session.update", "session", session.id, {"fields": sorted(changes)}, request)
    db.commit()
    return session_out(session, user)
