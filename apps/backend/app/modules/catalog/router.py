from fastapi import APIRouter, Depends, Request
from sqlalchemy import select

from app.core.deps import DB, AdminUser, StudentUser
from app.core.enums import ServiceCategory, ServiceKind
from app.core.errors import AppError, not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Money, Page, PageParams
from app.modules.audit.service import record
from app.modules.catalog import service
from app.modules.catalog.models import Coupon, PackageItem, Service
from app.modules.catalog.schemas import (
    AdminServiceOut,
    CouponIn,
    CouponOut,
    CouponValidateIn,
    CouponValidateOut,
    ServiceDetail,
    ServiceIn,
    ServiceSummary,
)
from app.modules.orders.models import OrderItem

router = APIRouter(tags=["catalog"])
admin_router = APIRouter(prefix="/admin", tags=["admin: catalog"])


@router.get("/catalog", response_model=list[ServiceSummary])
def list_catalog(db: DB, kind: ServiceKind | None = None, category: ServiceCategory | None = None) -> list[Service]:
    stmt = select(Service).where(Service.is_active.is_(True)).order_by(Service.sort_order, Service.id)
    if kind:
        stmt = stmt.where(Service.kind == kind)
    if category:
        stmt = stmt.where(Service.category == category)
    return list(db.scalars(stmt))


@router.get("/catalog/{slug}", response_model=ServiceDetail)
def get_catalog_item(slug: str, db: DB) -> Service:
    item = service.get_active_by_slug(db, slug)
    if item is None:
        raise not_found()
    return item


@router.post("/coupons/validate", response_model=CouponValidateOut)
def validate_coupon(data: CouponValidateIn, db: DB, _: StudentUser) -> CouponValidateOut:
    zero = Money(amount=0, currency=data.currency)
    try:
        coupon = service.find_usable_coupon(db, data.code, data.currency, data.service_ids)
    except AppError:
        return CouponValidateOut(valid=False, discount=zero, message="coupon_invalid")
    services = db.scalars(select(Service).where(Service.id.in_(data.service_ids))).all()
    lines = [(s.id, s.price_for(data.currency) or 0) for s in services]
    return CouponValidateOut(
        valid=True, discount=Money(amount=service.compute_discount(coupon, lines), currency=data.currency)
    )


# ---------------------------------------------------------------- admin: services


@admin_router.get("/services", response_model=Page[AdminServiceOut])
def admin_list_services(
    db: DB, _: AdminUser, kind: ServiceKind | None = None, params: PageParams = Depends(page_params)
) -> Page[AdminServiceOut]:
    stmt = select(Service).order_by(Service.sort_order, Service.id)
    if kind:
        stmt = stmt.where(Service.kind == kind)
    return paginate(db, stmt, params, AdminServiceOut.model_validate)


@admin_router.get("/services/{service_id}", response_model=AdminServiceOut)
def admin_get_service(service_id: int, db: DB, _: AdminUser) -> Service:
    item = db.get(Service, service_id)
    if item is None:
        raise not_found()
    return item


@admin_router.post("/services", response_model=AdminServiceOut, status_code=201)
def admin_create_service(data: ServiceIn, db: DB, user: AdminUser, request: Request) -> Service:
    item = service.save_service(db, data)
    record(db, user, "service.create", "service", item.id, {"name_en": data.name_en}, request)
    db.commit()
    return item


@admin_router.put("/services/{service_id}", response_model=AdminServiceOut)
def admin_update_service(service_id: int, data: ServiceIn, db: DB, user: AdminUser, request: Request) -> Service:
    item = db.get(Service, service_id)
    if item is None:
        raise not_found()
    item = service.save_service(db, data, item)
    record(
        db,
        user,
        "service.update",
        "service",
        item.id,
        {"name_en": data.name_en, "price_irr": data.price_irr, "price_eur": data.price_eur},
        request,
    )
    db.commit()
    return item


@admin_router.delete("/services/{service_id}", status_code=204)
def admin_delete_service(service_id: int, db: DB, user: AdminUser, request: Request) -> None:
    item = db.get(Service, service_id)
    if item is None:
        raise not_found()
    used = db.scalar(select(OrderItem.id).where(OrderItem.service_id == service_id).limit(1)) or db.scalar(
        select(PackageItem.id).where(PackageItem.service_id == service_id).limit(1)
    )
    if used:
        raise AppError("in_use", 409)  # deactivate instead of deleting once sold
    db.delete(item)
    record(db, user, "service.delete", "service", service_id, {"name_en": item.name_en}, request)
    db.commit()


# ---------------------------------------------------------------- admin: coupons


@admin_router.get("/coupons", response_model=Page[CouponOut])
def admin_list_coupons(db: DB, _: AdminUser, params: PageParams = Depends(page_params)) -> Page[CouponOut]:
    return paginate(db, select(Coupon).order_by(Coupon.id.desc()), params, service.coupon_out)


@admin_router.post("/coupons", response_model=CouponOut, status_code=201)
def admin_create_coupon(data: CouponIn, db: DB, user: AdminUser, request: Request) -> CouponOut:
    coupon = service.save_coupon(db, data)
    record(db, user, "coupon.create", "coupon", coupon.id, data.model_dump(mode="json"), request)
    db.commit()
    return service.coupon_out(coupon)


@admin_router.put("/coupons/{coupon_id}", response_model=CouponOut)
def admin_update_coupon(coupon_id: int, data: CouponIn, db: DB, user: AdminUser, request: Request) -> CouponOut:
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise not_found()
    coupon = service.save_coupon(db, data, coupon)
    record(db, user, "coupon.update", "coupon", coupon.id, data.model_dump(mode="json"), request)
    db.commit()
    return service.coupon_out(coupon)


@admin_router.delete("/coupons/{coupon_id}", status_code=204)
def admin_delete_coupon(coupon_id: int, db: DB, user: AdminUser, request: Request) -> None:
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise not_found()
    db.delete(coupon)
    record(db, user, "coupon.delete", "coupon", coupon_id, {"code": coupon.code}, request)
    db.commit()
