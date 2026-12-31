from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.enums import DiscountType, ServiceKind
from app.core.errors import AppError, field_error
from app.core.text import unique_slug
from app.modules.catalog.models import Coupon, PackageItem, Service
from app.modules.catalog.schemas import CouponIn, CouponOut, ServiceIn


def get_active_by_slug(db: Session, slug: str) -> Service | None:
    return db.scalar(select(Service).where(Service.slug == slug, Service.is_active.is_(True)))


def save_service(db: Session, data: ServiceIn, obj: Service | None = None) -> Service:
    obj = obj or Service()
    for key, value in data.model_dump(exclude={"slug", "package_items"}).items():
        setattr(obj, key, value)

    if data.slug:
        clash = db.scalar(select(Service.id).where(Service.slug == data.slug, Service.id != (obj.id or 0)))
        if clash:
            raise field_error("slug", "slug_taken", 409)
        obj.slug = data.slug
    elif not obj.slug:
        obj.slug = unique_slug(db, Service.slug, data.name_en, exclude_id=obj.id)

    items: list[PackageItem] = []
    for item in data.package_items:
        component = db.get(Service, item.service_id)
        if component is None or component.kind != ServiceKind.SERVICE or component.id == obj.id:
            raise field_error("package_items", "invalid")
        items.append(PackageItem(service_id=component.id, quantity=item.quantity))
    obj.package_items = items

    db.add(obj)
    db.flush()
    return obj


def coupon_out(coupon: Coupon) -> CouponOut:
    return CouponOut.model_validate(coupon)


def save_coupon(db: Session, data: CouponIn, obj: Coupon | None = None) -> Coupon:
    clash = db.scalar(select(Coupon.id).where(Coupon.code == data.code, Coupon.id != (obj.id if obj else 0)))
    if clash:
        raise field_error("code", "conflict", 409)
    obj = obj or Coupon()
    for key, value in data.model_dump(exclude={"service_ids"}).items():
        setattr(obj, key, value)
    obj.services = list(db.scalars(select(Service).where(Service.id.in_(data.service_ids)))) if data.service_ids else []
    db.add(obj)
    db.flush()
    return obj


def find_usable_coupon(db: Session, code: str, currency: str, service_ids: Sequence[int]) -> Coupon:
    coupon = db.scalar(select(Coupon).where(Coupon.code == code.strip().upper()))
    if (
        coupon is None
        or not coupon.is_active
        or (coupon.expires_at is not None and coupon.expires_at < utcnow())
        or (coupon.max_uses is not None and coupon.used_count >= coupon.max_uses)
        or (coupon.discount_type == DiscountType.FIXED and coupon.currency != currency)
    ):
        raise AppError("coupon_invalid", 422, [{"field": "coupon_code", "code": "coupon_invalid", "message": ""}])
    if coupon.services and not ({s.id for s in coupon.services} & set(service_ids)):
        raise AppError("coupon_invalid", 422, [{"field": "coupon_code", "code": "coupon_invalid", "message": ""}])
    return coupon


def compute_discount(coupon: Coupon, lines: Sequence[tuple[int, int]]) -> int:
    """`lines` = (service_id, line_total). Restricted coupons only discount matching lines."""
    eligible_ids = {s.id for s in coupon.services}
    eligible = sum(total for service_id, total in lines if not eligible_ids or service_id in eligible_ids)
    if coupon.discount_type == DiscountType.PERCENT:
        return eligible * coupon.value // 100
    return min(coupon.value, eligible)
