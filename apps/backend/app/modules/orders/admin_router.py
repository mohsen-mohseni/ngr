from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel
from sqlalchemy import or_, select

from app.core.db import utcnow
from app.core.deps import DB, AdminUser
from app.core.enums import OrderItemStatus, OrderStatus, ServiceRequestStatus
from app.core.errors import AppError, not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Page, PageParams
from app.modules.audit.service import record
from app.modules.auth.models import User
from app.modules.notifications import service as notifications
from app.modules.orders import service
from app.modules.orders.models import Order, OrderItem, Review, ServiceRequest
from app.modules.orders.schemas import (
    AdminOrderItemPatch,
    AdminOrderOut,
    AdminOrderPatch,
    AdminReviewOut,
    QuoteIn,
    RejectIn,
    ReviewOut,
    ServiceRequestOut,
)

router = APIRouter(prefix="/admin", tags=["admin: orders"])


@router.get("/orders", response_model=Page[AdminOrderOut])
def list_orders(
    db: DB,
    user: AdminUser,
    q: str | None = None,
    status: OrderStatus | None = None,
    mentor_id: int | None = None,
    params: PageParams = Depends(page_params),
) -> Page[AdminOrderOut]:
    stmt = select(Order).join(User, Order.student_id == User.id).order_by(Order.id.desc())
    if status:
        stmt = stmt.where(Order.status == status)
    if mentor_id:
        stmt = stmt.where(Order.mentor_id == mentor_id)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Order.number.ilike(like), User.email.ilike(like), User.full_name.ilike(like)))
    page = paginate(db, stmt, params, lambda o: o)
    items = service.admin_orders_out(db, user, page.items)
    return Page(items=items, total=page.total, page=page.page, page_size=page.page_size)


@router.get("/orders/{order_id}", response_model=AdminOrderOut)
def get_order(order_id: int, db: DB, user: AdminUser) -> AdminOrderOut:
    order = db.get(Order, order_id)
    if order is None:
        raise not_found()
    return service.admin_orders_out(db, user, [order])[0]


@router.patch("/orders/{order_id}", response_model=AdminOrderOut)
def update_order(
    order_id: int, data: AdminOrderPatch, db: DB, user: AdminUser, request: Request, background: BackgroundTasks
) -> AdminOrderOut:
    order = db.get(Order, order_id)
    if order is None:
        raise not_found()
    changes = data.model_dump(exclude_unset=True)
    if "mentor_id" in changes and changes["mentor_id"] != order.mentor_id:
        mentor = db.get(User, changes["mentor_id"]) if changes["mentor_id"] else None
        if changes["mentor_id"] and mentor is None:
            raise not_found()
        if mentor is None:
            order.mentor_id = None
        else:
            service.assign_mentor(db, order, mentor, background)
    if "status" in changes and changes["status"] != order.status:
        new_status = changes["status"]
        if new_status == OrderStatus.CANCELLED:
            service.cancel_order(order)
        elif new_status == OrderStatus.REFUNDED and order.status == OrderStatus.PAID:
            order.status = OrderStatus.REFUNDED
            for item in order.items:
                if item.status != OrderItemStatus.COMPLETED:
                    item.status = OrderItemStatus.CANCELLED
        elif new_status == OrderStatus.PAID and order.status in (
            OrderStatus.PENDING_PAYMENT,
            OrderStatus.AWAITING_VERIFICATION,
        ):
            # Payment received outside the platform (e.g. cash) — recorded explicitly in the audit log.
            service.mark_paid(db, order, background)
        else:
            raise AppError("invalid_state", 409)
    if "admin_note" in changes:
        order.admin_note = changes["admin_note"]
    record(db, user, "order.update", "order", order.id, data.model_dump(mode="json", exclude_unset=True), request)
    db.commit()
    return service.admin_orders_out(db, user, [order])[0]


@router.patch("/order-items/{item_id}", response_model=AdminOrderOut)
def update_order_item(
    item_id: int, data: AdminOrderItemPatch, db: DB, user: AdminUser, request: Request
) -> AdminOrderOut:
    item = db.get(OrderItem, item_id)
    if item is None:
        raise not_found()
    if data.status is not None:
        item.status = data.status
        if data.status == OrderItemStatus.COMPLETED and item.completed_at is None:
            item.completed_at = utcnow()
    if data.revisions_allowed is not None:
        item.revisions_allowed = data.revisions_allowed
    record(
        db, user, "order_item.update", "order_item", item.id, data.model_dump(mode="json", exclude_unset=True), request
    )
    db.commit()
    return service.admin_orders_out(db, user, [item.order])[0]


# ---------------------------------------------------------------- service requests


@router.get("/service-requests", response_model=Page[ServiceRequestOut])
def list_requests(
    db: DB, _: AdminUser, status: ServiceRequestStatus | None = None, params: PageParams = Depends(page_params)
) -> Page[ServiceRequestOut]:
    stmt = select(ServiceRequest).order_by(ServiceRequest.id.desc())
    if status:
        stmt = stmt.where(ServiceRequest.status == status)
    return paginate(db, stmt, params, service.request_out)


@router.post("/service-requests/{request_id}/quote", response_model=ServiceRequestOut)
def quote_request(
    request_id: int, data: QuoteIn, db: DB, user: AdminUser, request: Request, background: BackgroundTasks
) -> ServiceRequestOut:
    service_request = db.get(ServiceRequest, request_id)
    if service_request is None:
        raise not_found()
    service.quote_request(db, service_request, data.amount, data.currency, data.admin_note, background)
    record(db, user, "service_request.quote", "service_request", request_id, data.model_dump(mode="json"), request)
    db.commit()
    return service.request_out(service_request)


@router.post("/service-requests/{request_id}/reject", response_model=ServiceRequestOut)
def reject_request(
    request_id: int, data: RejectIn, db: DB, user: AdminUser, request: Request, background: BackgroundTasks
) -> ServiceRequestOut:
    service_request = db.get(ServiceRequest, request_id)
    if service_request is None:
        raise not_found()
    if service_request.status != ServiceRequestStatus.SUBMITTED:
        raise AppError("invalid_state", 409)
    service_request.status = ServiceRequestStatus.REJECTED
    service_request.admin_note = data.admin_note
    student = service_request.student
    notifications.notify(
        db,
        student,
        "request_rejected",
        {
            "service_name": service_request.service.name_fa
            if student.locale == "fa"
            else service_request.service.name_en,
            "note": data.admin_note,
        },
        link="/dashboard/requests",
        background=background,
    )
    record(db, user, "service_request.reject", "service_request", request_id, {"note": data.admin_note}, request)
    db.commit()
    return service.request_out(service_request)


# ---------------------------------------------------------------- reviews / testimonials


class ReviewPatch(BaseModel):
    is_published: bool
    display_name: str | None = None


def _admin_review(review: Review) -> AdminReviewOut:
    item = review.order_item
    student = item.order.student
    return AdminReviewOut.model_validate(
        {
            **ReviewOut.model_validate(review).model_dump(),
            "order_id": item.order_id,
            "service_title_fa": item.title_fa,
            "service_title_en": item.title_en,
            "student_id": student.id,
            "student_name": student.full_name,
            "student_email": student.email,
        }
    )


@router.get("/reviews", response_model=Page[AdminReviewOut])
def list_reviews(db: DB, _: AdminUser, params: PageParams = Depends(page_params)) -> Page[AdminReviewOut]:
    return paginate(db, select(Review).order_by(Review.id.desc()), params, _admin_review)


@router.patch("/reviews/{review_id}", response_model=AdminReviewOut)
def update_review(review_id: int, data: ReviewPatch, db: DB, user: AdminUser, request: Request) -> AdminReviewOut:
    review = db.get(Review, review_id)
    if review is None:
        raise not_found()
    if data.is_published and not review.allow_publish:
        raise AppError("forbidden", 403)  # the student did not consent to publication
    review.is_published = data.is_published
    if data.display_name:
        review.display_name = data.display_name.strip()[:100]
    record(db, user, "review.update", "review", review.id, data.model_dump(), request)
    db.commit()
    return _admin_review(review)
