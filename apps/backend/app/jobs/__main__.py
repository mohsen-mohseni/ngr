"""Periodic jobs.

python -m app.jobs loop               # what the `scheduler` container runs: every job every JOBS_INTERVAL_SECONDS
python -m app.jobs all                # every job once (e.g. from host cron)
python -m app.jobs session_reminders  # a single job
"""

import logging
import os
import sys
import time
from collections.abc import Callable
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.core.db import SessionLocal, utcnow
from app.core.enums import OrderItemStatus, OrderStatus, SessionStatus
from app.modules.notifications import service as notifications
from app.modules.orders import service as orders
from app.modules.orders.models import Order, OrderItem
from app.modules.sessions.models import MentoringSession
from app.modules.sessions.router import format_when
from app.modules.settings import service as site_settings

logger = logging.getLogger("app.jobs")


def session_reminders(db: Session) -> int:
    """Remind student and mentor ~24h before a session (once per scheduled time)."""
    now = utcnow()
    sessions = db.scalars(
        select(MentoringSession).where(
            MentoringSession.status == SessionStatus.SCHEDULED,
            MentoringSession.reminder_sent_at.is_(None),
            MentoringSession.scheduled_at > now,
            MentoringSession.scheduled_at <= now + timedelta(hours=24),
        )
    ).all()
    for session in sessions:
        for person, link in (
            (session.student, f"/dashboard/orders/{session.order_id}"),
            (session.mentor, f"/mentor/orders/{session.order_id}"),
        ):
            notifications.notify(
                db,
                person,
                "session_reminder",
                {"title": session.title, "when": format_when(session.scheduled_at, person.locale)},
                link=link,
            )
        session.reminder_sent_at = now
    return len(sessions)


def auto_confirm_items(db: Session) -> int:
    """Delivered items the student never confirmed become completed after `auto_confirm_days`."""
    days = int(site_settings.get_value(db, "auto_confirm_days") or 7)
    items = db.scalars(
        select(OrderItem).where(
            OrderItem.status == OrderItemStatus.DELIVERED,
            OrderItem.delivered_at < utcnow() - timedelta(days=days),
        )
    ).all()
    for item in items:
        orders.complete_item(db, item, background=None)
    return len(items)


def expire_orders(db: Session) -> int:
    """Cancel unpaid direct orders after `order_expiry_hours`."""
    return orders.expire_unpaid_orders(db)


def expire_packages(db: Session) -> int:
    """Close remaining work on paid orders whose validity window has ended."""
    expired = db.scalars(
        select(Order).where(
            Order.status == OrderStatus.PAID, Order.expires_at.is_not(None), Order.expires_at < utcnow()
        )
    ).all()
    count = 0
    for order in expired:
        for item in order.items:
            if item.status in (OrderItemStatus.NOT_STARTED, OrderItemStatus.IN_PROGRESS):
                item.status = OrderItemStatus.CANCELLED
                count += 1
    return count


JOBS: dict[str, Callable[[Session], int]] = {
    "session_reminders": session_reminders,
    "auto_confirm_items": auto_confirm_items,
    "expire_orders": expire_orders,
    "expire_packages": expire_packages,
}


def run(name: str) -> None:
    with SessionLocal() as db:
        try:
            affected = JOBS[name](db)
            db.commit()
            logger.info("job %s done (%d affected)", name, affected)
        except Exception:
            db.rollback()
            logger.exception("job %s failed", name)


def main(argv: list[str]) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    target = argv[1] if len(argv) > 1 else "all"
    if target == "loop":
        interval = int(os.environ.get("JOBS_INTERVAL_SECONDS", "300"))
        logger.info("scheduler started (interval %ss)", interval)
        while True:
            for name in JOBS:
                run(name)
            time.sleep(interval)
    if target != "all" and target not in JOBS:
        print(f"Unknown job '{target}'. Available: loop, all, {', '.join(JOBS)}", file=sys.stderr)
        return 2
    for name in JOBS if target == "all" else [target]:
        run(name)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
