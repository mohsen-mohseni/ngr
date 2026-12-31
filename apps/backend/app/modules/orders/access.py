"""Ownership rules shared across modules (documents, messages, sessions, mentor views)."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import OrderStatus
from app.core.errors import forbidden, not_found
from app.modules.auth.models import User
from app.modules.orders.models import Order

ACTIVE_ORDER_STATUSES = (OrderStatus.PAID, OrderStatus.AWAITING_VERIFICATION, OrderStatus.PENDING_PAYMENT)


def can_access_order(user: User, order: Order) -> bool:
    return user.is_admin or order.student_id == user.id or (order.mentor_id is not None and order.mentor_id == user.id)


def get_accessible_order(db: Session, user: User, order_id: int) -> Order:
    order = db.get(Order, order_id)
    if order is None:
        raise not_found()
    if not can_access_order(user, order):
        raise not_found()  # do not leak existence
    return order


def require_mentor_of(user: User, order: Order) -> None:
    if not (user.is_admin or order.mentor_id == user.id):
        raise forbidden()


def is_assigned_mentor(db: Session, mentor_id: int, student_id: int) -> bool:
    return (
        db.scalar(
            select(Order.id)
            .where(Order.mentor_id == mentor_id, Order.student_id == student_id, Order.status == OrderStatus.PAID)
            .limit(1)
        )
        is not None
    )
