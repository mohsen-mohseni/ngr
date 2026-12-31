"""Student-facing order, service-request and review endpoints."""

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import select

from app.core.deps import DB, CurrentUser, StudentUser, require_verified
from app.core.enums import OrderItemStatus, OrderStatus, ServiceRequestStatus
from app.core.errors import AppError, not_found
from app.modules.orders import service
from app.modules.orders.access import get_accessible_order
from app.modules.orders.models import Order, Review, ServiceRequest
from app.modules.orders.schemas import (
    OrderCreateIn,
    OrderOut,
    ReviewIn,
    ReviewOut,
    ServiceRequestIn,
    ServiceRequestOut,
)

router = APIRouter(tags=["orders"])
_verified = [Depends(require_verified)]


@router.post("/orders", response_model=OrderOut, status_code=201, dependencies=_verified)
def create_order(data: OrderCreateIn, db: DB, user: StudentUser, background: BackgroundTasks) -> OrderOut:
    order = service.create_direct_order(db, user, data, background)
    db.commit()
    return service.order_out(order)


@router.get("/orders", response_model=list[OrderOut])
def list_my_orders(db: DB, user: StudentUser) -> list[OrderOut]:
    orders = list(db.scalars(select(Order).where(Order.student_id == user.id).order_by(Order.id.desc())))
    return service.orders_out(db, user, orders)


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: DB, user: CurrentUser) -> OrderOut:
    order = get_accessible_order(db, user, order_id)
    return service.orders_out(db, user, [order])[0]


@router.post("/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_order(order_id: int, db: DB, user: StudentUser) -> OrderOut:
    order = db.get(Order, order_id)
    if order is None or order.student_id != user.id:
        raise not_found()
    if order.status != OrderStatus.PENDING_PAYMENT:
        raise AppError("invalid_state", 409)
    service.cancel_order(order)
    db.commit()
    return service.order_out(order)


@router.post("/service-requests", response_model=ServiceRequestOut, status_code=201, dependencies=_verified)
def create_service_request(
    data: ServiceRequestIn, db: DB, user: StudentUser, background: BackgroundTasks
) -> ServiceRequestOut:
    request = service.create_service_request(
        db, user, data.service_id, data.message.strip(), data.preferred_currency, background
    )
    db.commit()
    db.refresh(request)
    return service.request_out(request)


@router.get("/service-requests", response_model=list[ServiceRequestOut])
def list_my_requests(db: DB, user: StudentUser) -> list[ServiceRequestOut]:
    requests = db.scalars(
        select(ServiceRequest).where(ServiceRequest.student_id == user.id).order_by(ServiceRequest.id.desc())
    )
    return [service.request_out(r) for r in requests]


@router.post("/service-requests/{request_id}/cancel", response_model=ServiceRequestOut)
def cancel_request(request_id: int, db: DB, user: StudentUser) -> ServiceRequestOut:
    request = db.get(ServiceRequest, request_id)
    if request is None or request.student_id != user.id:
        raise not_found()
    if request.status != ServiceRequestStatus.SUBMITTED:
        raise AppError("invalid_state", 409)
    request.status = ServiceRequestStatus.CANCELLED
    db.commit()
    return service.request_out(request)


@router.post("/order-items/{item_id}/confirm", response_model=OrderOut)
def confirm_item(item_id: int, db: DB, user: StudentUser, background: BackgroundTasks) -> OrderOut:
    item = service.get_item_for_student(db, user, item_id)
    service.complete_item(db, item, background)
    db.commit()
    return service.order_out(item.order)


@router.post("/order-items/{item_id}/review", response_model=ReviewOut, status_code=201)
def review_item(item_id: int, data: ReviewIn, db: DB, user: StudentUser) -> Review:
    item = service.get_item_for_student(db, user, item_id)
    if item.status != OrderItemStatus.COMPLETED:
        raise AppError("invalid_state", 409)
    if item.review is not None:
        raise AppError("conflict", 409)
    review = Review(order_item_id=item.id, student_id=user.id, locale=user.locale, **data.model_dump())
    db.add(review)
    db.commit()
    return review
