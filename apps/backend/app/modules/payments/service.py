from datetime import datetime

from fastapi import BackgroundTasks, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import utcnow
from app.core.enums import Currency, DocumentKind, OrderStatus, PaymentMethod, PaymentStatus
from app.core.errors import AppError
from app.modules.auth.models import User
from app.modules.documents import service as documents
from app.modules.notifications import service as notifications
from app.modules.orders import service as orders
from app.modules.orders.models import Order
from app.modules.payments import zarinpal
from app.modules.payments.models import Payment


def _payable(order: Order) -> None:
    if order.status not in (OrderStatus.PENDING_PAYMENT, OrderStatus.AWAITING_VERIFICATION) or order.total <= 0:
        raise AppError("order_not_payable", 409)


def start_zarinpal(db: Session, order: Order, student: User) -> str:
    _payable(order)
    if order.currency != Currency.IRR:
        raise AppError("order_not_payable", 409)
    settings = get_settings()
    callback = f"{settings.backend_public_url.rstrip('/')}/api/v1/payments/zarinpal/callback"
    authority = zarinpal.request_payment(
        order.total, f"Order {order.number}", callback, email=student.email, mobile=student.phone
    )
    db.add(
        Payment(
            order_id=order.id,
            method=PaymentMethod.ZARINPAL,
            status=PaymentStatus.INITIATED,
            amount=order.total,
            currency=order.currency,
            gateway_authority=authority,
        )
    )
    db.commit()
    return zarinpal.start_pay_url(authority)


def complete_zarinpal(
    db: Session, authority: str, status: str, background: BackgroundTasks
) -> tuple[Order | None, bool]:
    """Handles the gateway callback. Returns (order, success). Safe to call repeatedly."""
    payment = db.scalar(select(Payment).where(Payment.gateway_authority == authority))
    if payment is None:
        return None, False
    order = payment.order
    if payment.status == PaymentStatus.SUCCEEDED:
        return order, True
    if payment.status != PaymentStatus.INITIATED:
        return order, False
    if status != "OK":
        payment.status = PaymentStatus.FAILED
        db.commit()
        return order, False

    result = zarinpal.verify_payment(payment.amount, authority)
    if not result.ok:
        payment.status = PaymentStatus.FAILED
        db.commit()
        return order, False

    payment.status = PaymentStatus.SUCCEEDED
    payment.gateway_ref_id = result.ref_id
    payment.card_pan = result.card_pan
    payment.paid_at = payment.verified_at = utcnow()
    if order.status in (OrderStatus.PENDING_PAYMENT, OrderStatus.AWAITING_VERIFICATION):
        orders.mark_paid(db, order, background)
    db.commit()
    return order, True


def submit_manual(
    db: Session,
    order: Order,
    student: User,
    receipt: UploadFile,
    reference: str,
    paid_at: datetime,
    payer_note: str | None,
    background: BackgroundTasks,
) -> Payment:
    _payable(order)
    pending = db.scalar(
        select(Payment.id).where(Payment.order_id == order.id, Payment.status == PaymentStatus.PENDING_VERIFICATION)
    )
    if pending is not None:
        raise AppError("conflict", 409)
    document = documents.upload(
        db, student, receipt, title=f"Receipt {order.number}", kind=DocumentKind.RECEIPT, order_id=order.id
    )
    payment = Payment(
        order_id=order.id,
        method=PaymentMethod.MANUAL_TRANSFER,
        status=PaymentStatus.PENDING_VERIFICATION,
        amount=order.total,
        currency=order.currency,
        reference=reference,
        paid_at=paid_at,
        payer_note=payer_note,
        receipt_document_id=document.id,
    )
    db.add(payment)
    order.status = OrderStatus.AWAITING_VERIFICATION
    db.flush()
    notifications.notify_admins(
        db, "admin_payment_pending", {"order_number": order.number}, link="/admin/payments", background=background
    )
    return payment


def approve_manual(db: Session, payment: Payment, admin: User, note: str | None, background: BackgroundTasks) -> None:
    if payment.status != PaymentStatus.PENDING_VERIFICATION:
        raise AppError("invalid_state", 409)
    payment.status = PaymentStatus.SUCCEEDED
    payment.verified_at = utcnow()
    payment.verified_by_id = admin.id
    payment.admin_note = note
    if payment.order.status in (OrderStatus.PENDING_PAYMENT, OrderStatus.AWAITING_VERIFICATION):
        orders.mark_paid(db, payment.order, background)


def reject_manual(db: Session, payment: Payment, admin: User, note: str, background: BackgroundTasks) -> None:
    if payment.status != PaymentStatus.PENDING_VERIFICATION:
        raise AppError("invalid_state", 409)
    payment.status = PaymentStatus.REJECTED
    payment.verified_at = utcnow()
    payment.verified_by_id = admin.id
    payment.admin_note = note
    order = payment.order
    if order.status == OrderStatus.AWAITING_VERIFICATION:
        order.status = OrderStatus.PENDING_PAYMENT
    notifications.notify(
        db,
        order.student,
        "payment_rejected",
        {"order_number": order.number, "note": note},
        link=f"/dashboard/orders/{order.id}",
        background=background,
    )


def refund(payment: Payment, note: str) -> None:
    if payment.status != PaymentStatus.SUCCEEDED:
        raise AppError("invalid_state", 409)
    payment.status = PaymentStatus.REFUNDED
    payment.admin_note = note
    order = payment.order
    if order.status == OrderStatus.PAID:
        order.status = OrderStatus.REFUNDED
