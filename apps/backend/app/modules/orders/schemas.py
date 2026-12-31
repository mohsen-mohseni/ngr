from pydantic import BaseModel, Field

from app.core.enums import Currency, OrderItemStatus, OrderStatus
from app.core.schemas import Money, ORMModel, TrimmedStr, UTCDateTime
from app.modules.catalog.schemas import ServiceSummary


class UserBrief(ORMModel):
    id: int
    full_name: str


class StudentBrief(UserBrief):
    email: str


class ReviewBrief(ORMModel):
    rating: int
    comment: str


class OrderItemOut(BaseModel):
    id: int
    service: ServiceSummary
    title_fa: str
    title_en: str
    quantity: int
    unit_price: Money
    status: str
    revisions_allowed: int
    revisions_used: int
    delivered_at: UTCDateTime | None
    completed_at: UTCDateTime | None
    package_service_id: int | None
    review: ReviewBrief | None


class OrderOut(BaseModel):
    id: int
    number: str
    status: str
    currency: str
    subtotal: Money
    discount: Money
    total: Money
    coupon_code: str | None
    mentor: UserBrief | None
    student: StudentBrief
    items: list[OrderItemOut]
    expires_at: UTCDateTime | None
    paid_at: UTCDateTime | None
    created_at: UTCDateTime
    unread_messages: int = 0
    service_request_id: int | None


class AdminOrderOut(OrderOut):
    admin_note: str | None


class OrderLineIn(BaseModel):
    service_id: int
    quantity: int = Field(1, ge=1, le=20)


class OrderCreateIn(BaseModel):
    items: list[OrderLineIn] = Field(min_length=1, max_length=20)
    currency: Currency
    coupon_code: str | None = Field(None, max_length=50)


class ServiceRequestIn(BaseModel):
    service_id: int
    message: str = Field(min_length=10, max_length=5000)
    preferred_currency: Currency = Currency.IRR


class ServiceRequestOut(BaseModel):
    id: int
    service: ServiceSummary
    status: str
    message: str
    preferred_currency: str
    quoted_amount: Money | None
    admin_note: str | None
    order_id: int | None
    created_at: UTCDateTime
    student: StudentBrief


class QuoteIn(BaseModel):
    amount: int = Field(ge=0)
    currency: Currency
    admin_note: str | None = Field(None, max_length=5000)


class RejectIn(BaseModel):
    admin_note: str = Field(min_length=2, max_length=5000)


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=5, max_length=3000)
    display_name: TrimmedStr = Field(min_length=2, max_length=100)
    allow_publish: bool = False


class ReviewOut(ORMModel):
    id: int
    order_item_id: int
    rating: int
    comment: str
    display_name: str
    locale: str
    allow_publish: bool
    is_published: bool
    created_at: UTCDateTime


class AdminReviewOut(ReviewOut):
    order_id: int
    service_title_fa: str
    service_title_en: str
    student_id: int
    student_name: str
    student_email: str


class AdminOrderPatch(BaseModel):
    mentor_id: int | None = None
    status: OrderStatus | None = None
    admin_note: str | None = None


class AdminOrderItemPatch(BaseModel):
    status: OrderItemStatus | None = None
    revisions_allowed: int | None = Field(None, ge=0, le=100)


class MentorItemPatch(BaseModel):
    status: OrderItemStatus


class DeliverIn(BaseModel):
    note: str | None = Field(None, max_length=5000)
    document_ids: list[int] = Field(default_factory=list, max_length=20)
