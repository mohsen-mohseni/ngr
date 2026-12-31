from pydantic import BaseModel, Field, HttpUrl

from app.core.enums import SessionStatus
from app.core.schemas import TrimmedStr, UTCDateTime
from app.modules.auth.models import User
from app.modules.orders.schemas import UserBrief
from app.modules.sessions.models import MentoringSession


class SessionOut(BaseModel):
    id: int
    order_id: int
    order_item_id: int | None
    title: str
    scheduled_at: UTCDateTime
    duration_minutes: int
    meeting_url: str | None
    status: str
    summary: str | None
    private_notes: str | None
    student: UserBrief
    mentor: UserBrief


class SessionCreateIn(BaseModel):
    order_id: int
    order_item_id: int | None = None
    title: TrimmedStr = Field(min_length=2, max_length=200)
    scheduled_at: UTCDateTime
    duration_minutes: int = Field(60, ge=10, le=480)
    meeting_url: HttpUrl | None = None


class SessionPatchIn(BaseModel):
    title: TrimmedStr | None = Field(None, min_length=2, max_length=200)
    scheduled_at: UTCDateTime | None = None
    duration_minutes: int | None = Field(None, ge=10, le=480)
    meeting_url: HttpUrl | None = None
    status: SessionStatus | None = None
    summary: str | None = Field(None, max_length=20000)
    private_notes: str | None = Field(None, max_length=20000)


def session_out(session: MentoringSession, viewer: User) -> SessionOut:
    """Private notes are visible to the mentor of the session and to admins only."""
    can_see_private = viewer.is_admin or viewer.id == session.mentor_id
    return SessionOut(
        id=session.id,
        order_id=session.order_id,
        order_item_id=session.order_item_id,
        title=session.title,
        scheduled_at=session.scheduled_at,
        duration_minutes=session.duration_minutes,
        meeting_url=session.meeting_url,
        status=session.status,
        summary=session.summary,
        private_notes=session.private_notes if can_see_private else None,
        student=UserBrief.model_validate(session.student),
        mentor=UserBrief.model_validate(session.mentor),
    )
