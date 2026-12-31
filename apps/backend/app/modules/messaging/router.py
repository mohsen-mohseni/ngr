from fastapi import APIRouter, BackgroundTasks, Query
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.core.deps import DB, CurrentUser
from app.core.schemas import UTCDateTime
from app.modules.auth.models import User
from app.modules.documents.router import DocumentOut
from app.modules.messaging import service
from app.modules.messaging.models import Message
from app.modules.orders.access import get_accessible_order
from app.modules.orders.models import Order

router = APIRouter(prefix="/orders/{order_id}/messages", tags=["messages"])


class SenderOut(BaseModel):
    id: int
    full_name: str
    role_hint: str


class MessageOut(BaseModel):
    id: int
    order_id: int
    sender: SenderOut
    body: str
    attachments: list[DocumentOut]
    created_at: UTCDateTime
    is_read: bool


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=10000)
    document_ids: list[int] = Field(default_factory=list, max_length=10)


def _role_hint(order: Order, sender: User) -> str:
    if sender.id == order.student_id:
        return "student"
    if sender.id == order.mentor_id:
        return "mentor"
    return "admin"


def _out(order: Order, message: Message, viewer: User, last_read: int) -> MessageOut:
    return MessageOut(
        id=message.id,
        order_id=message.order_id,
        sender=SenderOut(
            id=message.sender.id, full_name=message.sender.full_name, role_hint=_role_hint(order, message.sender)
        ),
        body=message.body,
        attachments=[DocumentOut.model_validate(d) for d in message.attachments],
        created_at=message.created_at,
        is_read=message.sender_id == viewer.id or message.id <= last_read,
    )


@router.get("", response_model=list[MessageOut])
def list_messages(
    order_id: int,
    db: DB,
    user: CurrentUser,
    before_id: int | None = None,
    limit: int = Query(50, ge=1, le=200),
) -> list[MessageOut]:
    order = get_accessible_order(db, user, order_id)
    stmt = select(Message).where(Message.order_id == order.id).order_by(Message.id.desc()).limit(limit)
    if before_id is not None:
        stmt = stmt.where(Message.id < before_id)
    messages = list(reversed(db.scalars(stmt).all()))
    last_read = service.last_read_id(db, order.id, user.id)
    result = [_out(order, m, user, last_read) for m in messages]
    if messages:
        service.mark_read(db, order.id, user.id, messages[-1].id)
        db.commit()
    return result


@router.post("", response_model=MessageOut, status_code=201)
def send_message(order_id: int, data: MessageIn, db: DB, user: CurrentUser, background: BackgroundTasks) -> MessageOut:
    order = get_accessible_order(db, user, order_id)
    message = service.post_message(db, order.id, user, data.body.strip(), data.document_ids)
    service.notify_counterparts(db, order, user, background)
    db.commit()
    return _out(order, message, user, message.id)
