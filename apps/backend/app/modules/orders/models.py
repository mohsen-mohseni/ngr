from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, IdMixin, TimestampMixin
from app.core.enums import OrderItemStatus, OrderStatus, ServiceRequestStatus
from app.modules.auth.models import User
from app.modules.catalog.models import Service


class ServiceRequest(IdMixin, TimestampMixin, Base):
    """A student's request for a package/custom service; the admin replies with a quote (which creates an order)."""

    __tablename__ = "service_requests"

    student_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    service_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("services.id", ondelete="RESTRICT"))
    status: Mapped[str] = mapped_column(String(20), default=ServiceRequestStatus.SUBMITTED, index=True)
    message: Mapped[str] = mapped_column(Text)
    preferred_currency: Mapped[str] = mapped_column(String(3))
    quoted_amount: Mapped[int | None] = mapped_column(BigInteger)
    quoted_currency: Mapped[str | None] = mapped_column(String(3))
    admin_note: Mapped[str | None] = mapped_column(Text)
    order_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("orders.id", ondelete="SET NULL", use_alter=True)
    )

    student: Mapped[User] = relationship(lazy="joined")
    service: Mapped[Service] = relationship(lazy="joined")


class Order(IdMixin, TimestampMixin, Base):
    __tablename__ = "orders"

    number: Mapped[str] = mapped_column(String(32), unique=True)
    student_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    mentor_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(24), default=OrderStatus.PENDING_PAYMENT, index=True)
    currency: Mapped[str] = mapped_column(String(3))
    subtotal: Mapped[int] = mapped_column(BigInteger)
    discount: Mapped[int] = mapped_column(BigInteger, default=0)
    total: Mapped[int] = mapped_column(BigInteger)
    coupon_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("coupons.id", ondelete="SET NULL"))
    coupon_code: Mapped[str | None] = mapped_column(String(50))
    service_request_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("service_requests.id", ondelete="SET NULL")
    )
    admin_note: Mapped[str | None] = mapped_column(Text)
    # End of the service validity window (set on payment from the longest item validity).
    expires_at: Mapped[datetime | None] = mapped_column(DateTime)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime)

    student: Mapped[User] = relationship(foreign_keys=[student_id], lazy="joined")
    mentor: Mapped[User | None] = relationship(foreign_keys=[mentor_id], lazy="joined")
    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", order_by="OrderItem.id", lazy="selectin"
    )


class OrderItem(IdMixin, TimestampMixin, Base):
    __tablename__ = "order_items"

    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    service_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("services.id", ondelete="RESTRICT"), index=True)
    # Set when this item was expanded from a package; the package price lives on the order.
    package_service_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("services.id", ondelete="SET NULL"))
    title_fa: Mapped[str] = mapped_column(String(200))
    title_en: Mapped[str] = mapped_column(String(200))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    unit_price: Mapped[int] = mapped_column(BigInteger, default=0)
    status: Mapped[str] = mapped_column(String(20), default=OrderItemStatus.NOT_STARTED, index=True)
    revisions_allowed: Mapped[int] = mapped_column(Integer, default=0)
    revisions_used: Mapped[int] = mapped_column(Integer, default=0)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime)

    order: Mapped[Order] = relationship(back_populates="items")
    service: Mapped[Service] = relationship(foreign_keys=[service_id], lazy="joined")
    review: Mapped["Review | None"] = relationship(back_populates="order_item", lazy="selectin", uselist=False)


class Review(IdMixin, TimestampMixin, Base):
    __tablename__ = "reviews"

    order_item_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("order_items.id", ondelete="CASCADE"), unique=True
    )
    student_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    rating: Mapped[int] = mapped_column(SmallInteger)
    comment: Mapped[str] = mapped_column(Text)
    display_name: Mapped[str] = mapped_column(String(100))
    locale: Mapped[str] = mapped_column(String(5))
    allow_publish: Mapped[bool] = mapped_column(Boolean, default=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, index=True)

    order_item: Mapped[OrderItem] = relationship(back_populates="review")
