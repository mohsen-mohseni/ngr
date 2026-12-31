"""Order lifecycle: creation (direct or from a quote), payment completion, item delivery and completion."""

import uuid
from datetime import timedelta

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.enums import (
    Currency,
    OrderItemStatus,
    OrderStatus,
    Role,
    ServiceKind,
    ServiceRequestStatus,
)
from app.core.errors import AppError, field_error
from app.core.schemas import Money
from app.modules.auth.models import User
from app.modules.catalog import service as catalog
from app.modules.catalog.models import Coupon, Service
from app.modules.catalog.schemas import ServiceSummary
from app.modules.messaging.service import unread_counts
from app.modules.notifications import service as notifications
from app.modules.orders.models import Order, OrderItem, ServiceRequest
from app.modules.orders.schemas import (
    AdminOrderOut,
    OrderCreateIn,
    OrderItemOut,
    OrderOut,
    ReviewBrief,
    ServiceRequestOut,
    StudentBrief,
    UserBrief,
)
from app.modules.profiles.service import require_complete
from app.modules.settings import service as site_settings

ORDER_PREFIX = "AWM"


# ---------------------------------------------------------------- serialization


def item_out(item: OrderItem, currency: str) -> OrderItemOut:
    return OrderItemOut(
        id=item.id,
        service=ServiceSummary.model_validate(item.service),
        title_fa=item.title_fa,
        title_en=item.title_en,
        quantity=item.quantity,
        unit_price=Money(amount=item.unit_price, currency=currency),
        status=item.status,
        revisions_allowed=item.revisions_allowed,
        revisions_used=item.revisions_used,
        delivered_at=item.delivered_at,
        completed_at=item.completed_at,
        package_service_id=item.package_service_id,
        review=ReviewBrief.model_validate(item.review) if item.review else None,
    )


def _order_data(order: Order, unread: int) -> dict[str, object]:
    def money(amount: int) -> Money:
        return Money(amount=amount, currency=order.currency)

    return {
        "id": order.id,
        "number": order.number,
        "status": order.status,
        "currency": order.currency,
        "subtotal": money(order.subtotal),
        "discount": money(order.discount),
        "total": money(order.total),
        "coupon_code": order.coupon_code,
        "mentor": UserBrief.model_validate(order.mentor) if order.mentor else None,
        "student": StudentBrief.model_validate(order.student),
        "items": [item_out(i, order.currency) for i in order.items],
        "expires_at": order.expires_at,
        "paid_at": order.paid_at,
        "created_at": order.created_at,
        "unread_messages": unread,
        "service_request_id": order.service_request_id,
    }


def order_out(order: Order, unread: int = 0) -> OrderOut:
    return OrderOut.model_validate(_order_data(order, unread))


def admin_order_out(order: Order, unread: int = 0) -> AdminOrderOut:
    return AdminOrderOut.model_validate({**_order_data(order, unread), "admin_note": order.admin_note})


def orders_out(db: Session, user: User, orders: list[Order]) -> list[OrderOut]:
    counts = unread_counts(db, user.id, [o.id for o in orders])
    return [order_out(o, counts.get(o.id, 0)) for o in orders]


def admin_orders_out(db: Session, user: User, orders: list[Order]) -> list[AdminOrderOut]:
    counts = unread_counts(db, user.id, [o.id for o in orders])
    return [admin_order_out(o, counts.get(o.id, 0)) for o in orders]


def request_out(request: ServiceRequest) -> ServiceRequestOut:
    quoted = (
        Money(amount=request.quoted_amount, currency=request.quoted_currency or request.preferred_currency)
        if request.quoted_amount is not None
        else None
    )
    return ServiceRequestOut(
        id=request.id,
        service=ServiceSummary.model_validate(request.service),
        status=request.status,
        message=request.message,
        preferred_currency=request.preferred_currency,
        quoted_amount=quoted,
        admin_note=request.admin_note,
        order_id=request.order_id,
        created_at=request.created_at,
        student=StudentBrief.model_validate(request.student),
    )


# ---------------------------------------------------------------- creation


def _build_items(service: Service, quantity: int, unit_price: int) -> list[OrderItem]:
    if service.kind == ServiceKind.PACKAGE:
        return [
            OrderItem(
                service_id=component.service.id,
                package_service_id=service.id,
                title_fa=component.service.name_fa,
                title_en=component.service.name_en,
                quantity=component.quantity * quantity,
                unit_price=0,
                revisions_allowed=component.service.revisions_included * component.quantity * quantity,
            )
            for component in service.package_items
        ]
    return [
        OrderItem(
            service_id=service.id,
            title_fa=service.name_fa,
            title_en=service.name_en,
            quantity=quantity,
            unit_price=unit_price,
            revisions_allowed=service.revisions_included * quantity,
        )
    ]


def _new_order(student: User, currency: str, subtotal: int, discount: int = 0) -> Order:
    return Order(
        number=f"TMP-{uuid.uuid4().hex[:24]}",
        student_id=student.id,
        currency=currency,
        subtotal=subtotal,
        discount=discount,
        total=max(subtotal - discount, 0),
        status=OrderStatus.PENDING_PAYMENT,
    )


def _assign_number(db: Session, order: Order) -> None:
    db.flush()
    order.number = f"{ORDER_PREFIX}-{order.created_at:%Y}-{order.id:05d}"


def create_direct_order(db: Session, student: User, data: OrderCreateIn, background: BackgroundTasks) -> Order:
    require_complete(db, student)
    lines: list[tuple[Service, int, int]] = []
    for line in data.items:
        service = db.get(Service, line.service_id)
        if service is None or not service.is_active or service.requires_request:
            raise field_error("items", "service_unavailable")
        price = service.price_for(data.currency)
        if price is None:
            raise field_error("items", "price_unavailable")
        lines.append((service, line.quantity, price))

    subtotal = sum(price * quantity for _, quantity, price in lines)
    coupon: Coupon | None = None
    discount = 0
    if data.coupon_code:
        coupon = catalog.find_usable_coupon(db, data.coupon_code, data.currency, [s.id for s, _, _ in lines])
        discount = catalog.compute_discount(coupon, [(s.id, p * q) for s, q, p in lines])

    order = _new_order(student, data.currency, subtotal, discount)
    if coupon is not None:
        order.coupon_id, order.coupon_code = coupon.id, coupon.code
    for service, quantity, price in lines:
        order.items.extend(_build_items(service, quantity, price))
    db.add(order)
    _assign_number(db, order)

    if order.total == 0:  # fully discounted
        mark_paid(db, order, background)
    return order


def create_service_request(
    db: Session, student: User, service_id: int, message: str, currency: Currency, background: BackgroundTasks
) -> ServiceRequest:
    require_complete(db, student)
    service = db.get(Service, service_id)
    if service is None or not service.is_active:
        raise field_error("service_id", "not_found")
    request = ServiceRequest(student_id=student.id, service_id=service.id, message=message, preferred_currency=currency)
    db.add(request)
    db.flush()
    notifications.notify_admins(
        db,
        "admin_new_request",
        {"student_name": student.full_name, "service_name": service.name_fa},
        link="/admin/service-requests",
        background=background,
    )
    return request


def quote_request(
    db: Session, request: ServiceRequest, amount: int, currency: Currency, note: str | None, background: BackgroundTasks
) -> Order:
    if request.status != ServiceRequestStatus.SUBMITTED:
        raise AppError("invalid_state", 409)
    order = _new_order(request.student, currency, amount)
    order.service_request_id = request.id
    order.items.extend(_build_items(request.service, 1, amount))
    db.add(order)
    _assign_number(db, order)

    request.status = ServiceRequestStatus.QUOTED
    request.quoted_amount, request.quoted_currency, request.admin_note = amount, currency, note
    request.order_id = order.id
    notifications.notify(
        db,
        request.student,
        "request_quoted",
        {"service_name": request.service.name_fa if request.student.locale == "fa" else request.service.name_en},
        link=f"/dashboard/orders/{order.id}",
        background=background,
    )
    if amount == 0:
        mark_paid(db, order, background)
    return order


# ---------------------------------------------------------------- payment completion


def _default_mentor(db: Session) -> User | None:
    mentor_id = site_settings.get_value(db, "default_mentor_id")
    if not mentor_id:
        return None
    mentor = db.get(User, int(mentor_id))
    if mentor is None or not mentor.is_active or not mentor.has_role(Role.MENTOR):
        return None
    return mentor


def mark_paid(db: Session, order: Order, background: BackgroundTasks | None) -> None:
    if order.status == OrderStatus.PAID:
        return
    now = utcnow()
    order.status = OrderStatus.PAID
    order.paid_at = now

    validity: list[int] = []
    for item in order.items:
        if item.service.validity_days:
            validity.append(item.service.validity_days)
        if item.package_service_id and (package := db.get(Service, item.package_service_id)) and package.validity_days:
            validity.append(package.validity_days)
    order.expires_at = now + timedelta(days=max(validity)) if validity else None

    if order.coupon_id is not None:
        coupon = db.get(Coupon, order.coupon_id)
        if coupon is not None:
            coupon.used_count += 1

    notifications.notify(
        db,
        order.student,
        "payment_succeeded",
        {"order_number": order.number},
        link=f"/dashboard/orders/{order.id}",
        background=background,
    )
    if order.mentor_id is None and (mentor := _default_mentor(db)) is not None:
        assign_mentor(db, order, mentor, background)


def assign_mentor(db: Session, order: Order, mentor: User, background: BackgroundTasks | None) -> None:
    if not mentor.has_role(Role.MENTOR) or not mentor.is_active:
        raise field_error("mentor_id", "invalid")
    order.mentor_id = mentor.id
    order.mentor = mentor
    if order.status == OrderStatus.PAID:
        notifications.notify(
            db,
            mentor,
            "mentor_assigned",
            {"order_number": order.number, "student_name": order.student.full_name},
            link=f"/mentor/orders/{order.id}",
            background=background,
        )


def cancel_order(order: Order) -> None:
    if order.status not in (OrderStatus.PENDING_PAYMENT, OrderStatus.AWAITING_VERIFICATION):
        raise AppError("invalid_state", 409)
    order.status = OrderStatus.CANCELLED
    order.cancelled_at = utcnow()
    for item in order.items:
        item.status = OrderItemStatus.CANCELLED


# ---------------------------------------------------------------- item workflow


def deliver_item(db: Session, item: OrderItem, background: BackgroundTasks) -> None:
    if item.order.status != OrderStatus.PAID or item.status in (OrderItemStatus.COMPLETED, OrderItemStatus.CANCELLED):
        raise AppError("invalid_state", 409)
    if item.delivered_at is not None:
        # The first delivery is free; each further delivery consumes one included revision.
        if item.revisions_used >= item.revisions_allowed:
            raise AppError("revision_limit_reached", 409)
        item.revisions_used += 1
    item.status = OrderItemStatus.DELIVERED
    item.delivered_at = utcnow()
    student = item.order.student
    notifications.notify(
        db,
        student,
        "item_delivered",
        {"item_title": item.title_fa if student.locale == "fa" else item.title_en},
        link=f"/dashboard/orders/{item.order_id}",
        background=background,
    )


def complete_item(db: Session, item: OrderItem, background: BackgroundTasks | None) -> None:
    if item.status != OrderItemStatus.DELIVERED:
        raise AppError("invalid_state", 409)
    item.status = OrderItemStatus.COMPLETED
    item.completed_at = utcnow()
    mentor = item.order.mentor
    if mentor is not None:
        notifications.notify(
            db,
            mentor,
            "item_completed",
            {
                "item_title": item.title_fa if mentor.locale == "fa" else item.title_en,
                "order_number": item.order.number,
            },
            link=f"/mentor/orders/{item.order_id}",
            background=background,
        )


def get_item_for_student(db: Session, student: User, item_id: int) -> OrderItem:
    item = db.get(OrderItem, item_id)
    if item is None or item.order.student_id != student.id:
        raise AppError("not_found", 404)
    return item


def expire_unpaid_orders(db: Session) -> int:
    hours = int(site_settings.get_value(db, "order_expiry_hours") or 48)
    cutoff = utcnow() - timedelta(hours=hours)
    orders = db.scalars(
        select(Order).where(Order.status == OrderStatus.PENDING_PAYMENT, Order.created_at < cutoff)
    ).all()
    expired = 0
    for order in orders:
        # Quoted orders stay open: the admin set the price explicitly and the student may pay later.
        if order.service_request_id is None:
            cancel_order(order)
            expired += 1
    return expired
