from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, IdMixin, TimestampMixin
from app.core.enums import Currency, ServiceKind


class Service(IdMixin, TimestampMixin, Base):
    """A sellable service or a package (bundle of services). Bilingual via *_fa / *_en columns."""

    __tablename__ = "services"

    slug: Mapped[str] = mapped_column(String(160), unique=True)
    kind: Mapped[str] = mapped_column(String(10), default=ServiceKind.SERVICE, index=True)
    category: Mapped[str] = mapped_column(String(32), index=True)
    name_fa: Mapped[str] = mapped_column(String(200))
    name_en: Mapped[str] = mapped_column(String(200))
    summary_fa: Mapped[str | None] = mapped_column(String(500))
    summary_en: Mapped[str | None] = mapped_column(String(500))
    description_fa: Mapped[str | None] = mapped_column(Text)
    description_en: Mapped[str | None] = mapped_column(Text)
    deliverables_fa: Mapped[str | None] = mapped_column(Text)
    deliverables_en: Mapped[str | None] = mapped_column(Text)
    duration_note_fa: Mapped[str | None] = mapped_column(String(200))
    duration_note_en: Mapped[str | None] = mapped_column(String(200))
    price_irr: Mapped[int | None] = mapped_column(BigInteger)
    price_eur: Mapped[int | None] = mapped_column(BigInteger)
    requires_request: Mapped[bool] = mapped_column(Boolean, default=False)
    revisions_included: Mapped[int] = mapped_column(Integer, default=0)
    validity_days: Mapped[int | None] = mapped_column(Integer)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    seo_title_fa: Mapped[str | None] = mapped_column(String(255))
    seo_title_en: Mapped[str | None] = mapped_column(String(255))
    seo_description_fa: Mapped[str | None] = mapped_column(String(500))
    seo_description_en: Mapped[str | None] = mapped_column(String(500))

    package_items: Mapped[list["PackageItem"]] = relationship(
        foreign_keys="PackageItem.package_id",
        cascade="all, delete-orphan",
        lazy="selectin",
        order_by="PackageItem.id",
    )

    def price_for(self, currency: Currency | str) -> int | None:
        return self.price_irr if currency == Currency.IRR else self.price_eur


class PackageItem(IdMixin, Base):
    __tablename__ = "package_items"
    __table_args__ = (UniqueConstraint("package_id", "service_id"),)

    package_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("services.id", ondelete="CASCADE"))
    service_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("services.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1)

    service: Mapped[Service] = relationship(foreign_keys=[service_id], lazy="joined")


coupon_services = Table(
    "coupon_services",
    Base.metadata,
    Column("coupon_id", BigInteger, ForeignKey("coupons.id", ondelete="CASCADE"), primary_key=True),
    Column("service_id", BigInteger, ForeignKey("services.id", ondelete="CASCADE"), primary_key=True),
)


class Coupon(IdMixin, TimestampMixin, Base):
    __tablename__ = "coupons"

    code: Mapped[str] = mapped_column(String(50), unique=True)
    discount_type: Mapped[str] = mapped_column(String(10))
    # percent: 1..100; fixed: amount in minor units of `currency`.
    value: Mapped[int] = mapped_column(BigInteger)
    currency: Mapped[str | None] = mapped_column(String(3))
    max_uses: Mapped[int | None] = mapped_column(Integer)
    used_count: Mapped[int] = mapped_column(Integer, default=0)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    services: Mapped[list[Service]] = relationship(secondary=coupon_services, lazy="selectin")

    @property
    def service_ids(self) -> list[int]:
        return [s.id for s in self.services]
