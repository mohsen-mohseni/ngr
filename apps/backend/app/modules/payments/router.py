from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, Request, UploadFile
from fastapi.responses import RedirectResponse
from sqlalchemy import select

from app.core.config import get_settings
from app.core.deps import DB, AdminUser, StudentUser, require_verified
from app.core.enums import PaymentStatus
from app.core.errors import not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Page, PageParams, to_naive_utc
from app.modules.audit.service import record
from app.modules.orders.models import Order
from app.modules.payments import service
from app.modules.payments.models import Payment
from app.modules.payments.schemas import (
    AdminNoteIn,
    PaymentOut,
    RedirectOut,
    RequiredNoteIn,
    payment_out,
)

router = APIRouter(tags=["payments"])
admin_router = APIRouter(prefix="/admin/payments", tags=["admin: payments"])
_verified = [Depends(require_verified)]


def _own_order(db: DB, user: StudentUser, order_id: int) -> Order:
    order = db.get(Order, order_id)
    if order is None or order.student_id != user.id:
        raise not_found()
    return order


@router.post("/orders/{order_id}/pay/zarinpal", response_model=RedirectOut, dependencies=_verified)
def pay_with_zarinpal(order_id: int, db: DB, user: StudentUser) -> RedirectOut:
    order = _own_order(db, user, order_id)
    return RedirectOut(redirect_url=service.start_zarinpal(db, order, user))


@router.get("/payments/zarinpal/callback", include_in_schema=False)
def zarinpal_callback(
    db: DB,
    background: BackgroundTasks,
    authority: str = Query(alias="Authority", max_length=64),
    status: str = Query(alias="Status", max_length=10),
) -> RedirectResponse:
    order, ok = service.complete_zarinpal(db, authority, status, background)
    frontend = get_settings().frontend_url.rstrip("/")
    if order is None:
        return RedirectResponse(f"{frontend}/fa/dashboard/orders?payment=failed", status_code=302)
    locale = order.student.locale or "fa"
    result = "success" if ok else "failed"
    return RedirectResponse(f"{frontend}/{locale}/dashboard/orders/{order.id}?payment={result}", status_code=302)


@router.post("/orders/{order_id}/pay/manual", response_model=PaymentOut, status_code=201, dependencies=_verified)
def pay_manually(
    order_id: int,
    db: DB,
    user: StudentUser,
    background: BackgroundTasks,
    receipt: Annotated[UploadFile, File()],
    reference: Annotated[str, Form(min_length=2, max_length=100)],
    paid_at: Annotated[datetime, Form()],
    payer_note: Annotated[str | None, Form(max_length=2000)] = None,
) -> PaymentOut:
    order = _own_order(db, user, order_id)
    payment = service.submit_manual(
        db, order, user, receipt, reference.strip(), to_naive_utc(paid_at), payer_note, background
    )
    db.commit()
    return payment_out(payment)


@router.get("/payments", response_model=list[PaymentOut])
def my_payments(db: DB, user: StudentUser) -> list[PaymentOut]:
    payments = db.scalars(select(Payment).join(Order).where(Order.student_id == user.id).order_by(Payment.id.desc()))
    return [payment_out(p) for p in payments]


# ---------------------------------------------------------------- admin


def _payment(db: DB, payment_id: int) -> Payment:
    payment = db.get(Payment, payment_id)
    if payment is None:
        raise not_found()
    return payment


@admin_router.get("", response_model=Page[PaymentOut])
def admin_list_payments(
    db: DB, _: AdminUser, status: PaymentStatus | None = None, params: PageParams = Depends(page_params)
) -> Page[PaymentOut]:
    stmt = select(Payment).order_by(Payment.id.desc())
    if status:
        stmt = stmt.where(Payment.status == status)
    return paginate(db, stmt, params, payment_out)


@admin_router.post("/{payment_id}/approve", response_model=PaymentOut)
def admin_approve(
    payment_id: int, data: AdminNoteIn, db: DB, user: AdminUser, request: Request, background: BackgroundTasks
) -> PaymentOut:
    payment = _payment(db, payment_id)
    service.approve_manual(db, payment, user, data.admin_note, background)
    record(db, user, "payment.approve", "payment", payment.id, {"order_id": payment.order_id}, request)
    db.commit()
    return payment_out(payment)


@admin_router.post("/{payment_id}/reject", response_model=PaymentOut)
def admin_reject(
    payment_id: int, data: RequiredNoteIn, db: DB, user: AdminUser, request: Request, background: BackgroundTasks
) -> PaymentOut:
    payment = _payment(db, payment_id)
    service.reject_manual(db, payment, user, data.admin_note, background)
    record(db, user, "payment.reject", "payment", payment.id, {"note": data.admin_note}, request)
    db.commit()
    return payment_out(payment)


@admin_router.post("/{payment_id}/refund", response_model=PaymentOut)
def admin_refund(payment_id: int, data: RequiredNoteIn, db: DB, user: AdminUser, request: Request) -> PaymentOut:
    payment = _payment(db, payment_id)
    service.refund(payment, data.admin_note)
    record(db, user, "payment.refund", "payment", payment.id, {"note": data.admin_note}, request)
    db.commit()
    return payment_out(payment)
