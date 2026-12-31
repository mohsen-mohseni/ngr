"""In-app + email notifications. Texts are rendered in the recipient's locale at creation time."""

import html
from typing import Any

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.email import send_email
from app.core.enums import Role
from app.modules.auth.models import User, UserRole
from app.modules.notifications.models import Notification

# type -> locale -> (title, body). Bodies use str.format placeholders.
TEMPLATES: dict[str, dict[str, tuple[str, str]]] = {
    "payment_succeeded": {
        "fa": ("پرداخت تأیید شد", "پرداخت سفارش {order_number} با موفقیت ثبت شد. کار روی سفارش شما به‌زودی آغاز می‌شود."),
        "en": (
            "Payment confirmed",
            "Payment for order {order_number} was successful. Work on your order will start soon.",
        ),
    },
    "payment_rejected": {
        "fa": ("پرداخت تأیید نشد", "پرداخت دستی سفارش {order_number} تأیید نشد. توضیح: {note}"),
        "en": ("Payment not approved", "The manual payment for order {order_number} was not approved. Note: {note}"),
    },
    "request_quoted": {
        "fa": (
            "پیشنهاد قیمت آماده است",
            "برای درخواست «{service_name}» پیشنهاد قیمت ثبت شد. می‌توانید سفارش را مشاهده و پرداخت کنید.",
        ),
        "en": (
            "Your quote is ready",
            "A quote was issued for your “{service_name}” request. You can review and pay for the order.",
        ),
    },
    "request_rejected": {
        "fa": ("درخواست شما بررسی شد", "متأسفانه درخواست «{service_name}» پذیرفته نشد. توضیح: {note}"),
        "en": (
            "Your request was reviewed",
            "Unfortunately your “{service_name}” request could not be accepted. Note: {note}",
        ),
    },
    "mentor_assigned": {
        "fa": ("سفارش جدید به شما سپرده شد", "سفارش {order_number} از {student_name} به شما سپرده شد."),
        "en": ("New order assigned", "Order {order_number} from {student_name} has been assigned to you."),
    },
    "new_message": {
        "fa": ("پیام جدید", "{sender_name} در سفارش {order_number} پیام جدیدی فرستاد."),
        "en": ("New message", "{sender_name} sent a new message on order {order_number}."),
    },
    "item_delivered": {
        "fa": ("نسخهٔ جدید تحویل شد", "«{item_title}» تحویل داده شد. لطفاً بررسی کنید و در صورت رضایت آن را تأیید کنید."),
        "en": (
            "New delivery",
            "“{item_title}” has been delivered. Please review it and confirm when you are satisfied.",
        ),
    },
    "item_completed": {
        "fa": ("خدمت تکمیل شد", "«{item_title}» در سفارش {order_number} تکمیل شد."),
        "en": ("Service completed", "“{item_title}” on order {order_number} has been completed."),
    },
    "session_scheduled": {
        "fa": ("جلسهٔ مشاوره تنظیم شد", "جلسهٔ «{title}» برای {when} تنظیم شد."),
        "en": ("Session scheduled", "Your session “{title}” is scheduled for {when}."),
    },
    "session_updated": {
        "fa": ("جلسهٔ مشاوره به‌روزرسانی شد", "جزئیات جلسهٔ «{title}» تغییر کرد. زمان: {when}"),
        "en": ("Session updated", "Details of your session “{title}” changed. Time: {when}"),
    },
    "session_reminder": {
        "fa": ("یادآوری جلسه", "جلسهٔ «{title}» در {when} برگزار می‌شود."),
        "en": ("Session reminder", "Your session “{title}” takes place at {when}."),
    },
    "admin_new_lead": {
        "fa": ("درخواست تماس جدید", "{name} یک پیام جدید ({kind}) فرستاد."),
        "en": ("New lead", "{name} submitted a new {kind} request."),
    },
    "admin_new_request": {
        "fa": ("درخواست خدمت جدید", "{student_name} درخواست «{service_name}» را ثبت کرد."),
        "en": ("New service request", "{student_name} requested “{service_name}”."),
    },
    "admin_payment_pending": {
        "fa": ("پرداخت در انتظار تأیید", "برای سفارش {order_number} رسید پرداخت دستی ثبت شد."),
        "en": ("Payment awaiting verification", "A manual payment receipt was submitted for order {order_number}."),
    },
    "admin_deletion_request": {
        "fa": ("درخواست حذف حساب", "{name} درخواست حذف حساب کاربری داده است."),
        "en": ("Account deletion request", "{name} requested account deletion."),
    },
}


class _SafeDict(dict[str, Any]):
    def __missing__(self, key: str) -> str:
        return ""


def _render(type_: str, locale: str, params: dict[str, Any]) -> tuple[str, str]:
    template = TEMPLATES[type_].get(locale) or TEMPLATES[type_]["en"]
    values = _SafeDict({k: "" if v is None else v for k, v in params.items()})
    return template[0].format_map(values), template[1].format_map(values)


def frontend_link(locale: str, path: str) -> str:
    return f"{get_settings().frontend_url.rstrip('/')}/{locale}{path}"


def _email_body(title: str, body: str, url: str | None, locale: str) -> tuple[str, str]:
    cta = "مشاهده" if locale == "fa" else "Open"
    direction = "rtl" if locale == "fa" else "ltr"
    text = f"{body}\n\n{url}" if url else body
    link_html = f'<p><a href="{html.escape(url)}">{cta}</a></p>' if url else ""
    html_body = (
        f'<div dir="{direction}" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.8">'
        f"<h2>{html.escape(title)}</h2><p>{html.escape(body)}</p>{link_html}</div>"
    )
    return text, html_body


def notify(
    db: Session,
    user: User,
    type_: str,
    params: dict[str, Any],
    *,
    link: str | None = None,
    email: bool = True,
    background: BackgroundTasks | None = None,
) -> Notification:
    title, body = _render(type_, user.locale, params)
    notification = Notification(user_id=user.id, type=type_, title=title, body=body, link=link)
    db.add(notification)
    if email and user.is_active and user.anonymized_at is None:
        url = frontend_link(user.locale, link) if link else None
        text, html_body = _email_body(title, body, url, user.locale)
        if background is not None:
            background.add_task(send_email, user.email, title, text, html_body)
        else:
            send_email(user.email, title, text, html_body)
    return notification


def notify_admins(
    db: Session,
    type_: str,
    params: dict[str, Any],
    *,
    link: str | None = None,
    background: BackgroundTasks | None = None,
) -> None:
    admins = db.scalars(select(User).join(UserRole).where(UserRole.role == Role.ADMIN, User.is_active.is_(True))).all()
    for admin in admins:
        notify(db, admin, type_, params, link=link, background=background)


def send_verification_email(user: User, token: str, background: BackgroundTasks) -> None:
    url = frontend_link(user.locale, f"/verify-email?token={token}")
    if user.locale == "fa":
        title = "تأیید ایمیل"
        body = f"{user.full_name} عزیز، برای فعال‌سازی حساب خود روی لینک زیر بزنید. این لینک ۴۸ ساعت معتبر است."
    else:
        title = "Verify your email"
        body = f"Hi {user.full_name}, please confirm your email address using the link below. It is valid for 48 hours."
    text, html_body = _email_body(title, body, url, user.locale)
    background.add_task(send_email, user.email, title, text, html_body)


def send_password_reset_email(user: User, token: str, background: BackgroundTasks) -> None:
    url = frontend_link(user.locale, f"/reset-password?token={token}")
    if user.locale == "fa":
        title = "بازیابی رمز عبور"
        body = (
            "برای تعیین رمز عبور جدید روی لینک زیر بزنید. اگر این درخواست را شما نداده‌اید، این ایمیل را نادیده بگیرید."
        )
    else:
        title = "Reset your password"
        body = "Use the link below to choose a new password. If you did not request this, you can ignore this email."
    text, html_body = _email_body(title, body, url, user.locale)
    background.add_task(send_email, user.email, title, text, html_body)
