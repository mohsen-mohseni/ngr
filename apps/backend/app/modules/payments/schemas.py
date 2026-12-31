from pydantic import BaseModel, Field

from app.core.schemas import Money, UTCDateTime
from app.modules.payments.models import Payment


class PaymentOut(BaseModel):
    id: int
    order_id: int
    order_number: str
    method: str
    status: str
    amount: Money
    reference: str | None
    gateway_ref: str | None
    receipt_document_id: int | None
    payer_note: str | None
    admin_note: str | None
    paid_at: UTCDateTime | None
    verified_at: UTCDateTime | None
    created_at: UTCDateTime


class RedirectOut(BaseModel):
    redirect_url: str


class AdminNoteIn(BaseModel):
    admin_note: str | None = Field(None, max_length=5000)


class RequiredNoteIn(BaseModel):
    admin_note: str = Field(min_length=2, max_length=5000)


def payment_out(payment: Payment) -> PaymentOut:
    return PaymentOut(
        id=payment.id,
        order_id=payment.order_id,
        order_number=payment.order.number,
        method=payment.method,
        status=payment.status,
        amount=Money(amount=payment.amount, currency=payment.currency),
        reference=payment.reference,
        gateway_ref=payment.gateway_ref_id,
        receipt_document_id=payment.receipt_document_id,
        payer_note=payment.payer_note,
        admin_note=payment.admin_note,
        paid_at=payment.paid_at,
        verified_at=payment.verified_at,
        created_at=payment.created_at,
    )
