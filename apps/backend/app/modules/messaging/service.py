from collections.abc import Sequence

from fastapi import BackgroundTasks
from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.core.errors import field_error
from app.modules.auth.models import User
from app.modules.documents.models import Document
from app.modules.messaging.models import Message, OrderReadState
from app.modules.notifications import service as notifications
from app.modules.orders.models import Order


def unread_counts(db: Session, user_id: int, order_ids: Sequence[int]) -> dict[int, int]:
    if not order_ids:
        return {}
    stmt = (
        select(Message.order_id, func.count())
        .outerjoin(
            OrderReadState,
            and_(OrderReadState.order_id == Message.order_id, OrderReadState.user_id == user_id),
        )
        .where(
            Message.order_id.in_(order_ids),
            Message.sender_id != user_id,
            Message.id > func.coalesce(OrderReadState.last_read_message_id, 0),
        )
        .group_by(Message.order_id)
    )
    return {order_id: count for order_id, count in db.execute(stmt)}


def total_unread(db: Session, user_id: int, order_ids: Sequence[int]) -> int:
    return sum(unread_counts(db, user_id, order_ids).values())


def mark_read(db: Session, order_id: int, user_id: int, last_message_id: int) -> None:
    state = db.get(OrderReadState, (order_id, user_id))
    if state is None:
        db.add(OrderReadState(order_id=order_id, user_id=user_id, last_read_message_id=last_message_id))
    elif last_message_id > state.last_read_message_id:
        state.last_read_message_id = last_message_id


def last_read_id(db: Session, order_id: int, user_id: int) -> int:
    state = db.get(OrderReadState, (order_id, user_id))
    return state.last_read_message_id if state else 0


def post_message(
    db: Session,
    order_id: int,
    sender: User,
    body: str,
    document_ids: Sequence[int] = (),
) -> Message:
    attachments: list[Document] = []
    if document_ids:
        attachments = list(db.scalars(select(Document).where(Document.id.in_(document_ids))))
        if len(attachments) != len(set(document_ids)):
            raise field_error("document_ids", "not_found")
        for document in attachments:
            # Only files of this order, or the sender's own files, can be attached.
            if (
                document.order_id != order_id
                and document.owner_id != sender.id
                and document.uploaded_by_id != sender.id
            ):
                raise field_error("document_ids", "forbidden")
            if document.order_id is None:
                document.order_id = order_id
    message = Message(order_id=order_id, sender_id=sender.id, body=body, attachments=attachments)
    db.add(message)
    db.flush()
    mark_read(db, order_id, sender.id, message.id)
    return message


def notify_counterparts(db: Session, order: Order, sender: User, background: BackgroundTasks | None) -> None:
    params = {"sender_name": sender.full_name, "order_number": order.number}
    if sender.id == order.student_id:
        if order.mentor is not None:
            notifications.notify(
                db, order.mentor, "new_message", params, link=f"/mentor/orders/{order.id}", background=background
            )
        else:
            notifications.notify_admins(
                db, "new_message", params, link=f"/admin/orders/{order.id}", background=background
            )
    else:
        notifications.notify(
            db, order.student, "new_message", params, link=f"/dashboard/orders/{order.id}", background=background
        )
