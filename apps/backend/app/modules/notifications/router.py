from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select, update

from app.core.deps import DB, CurrentUser
from app.core.errors import not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import ORMModel, Page, PageParams, UTCDateTime
from app.modules.notifications.models import Notification

router = APIRouter(prefix="/notifications", tags=["notifications"])


class NotificationOut(ORMModel):
    id: int
    type: str
    title: str
    body: str
    link: str | None
    is_read: bool
    created_at: UTCDateTime


class CountOut(BaseModel):
    count: int


@router.get("", response_model=Page[NotificationOut])
def list_notifications(
    db: DB, user: CurrentUser, unread_only: bool = False, params: PageParams = Depends(page_params)
) -> Page[NotificationOut]:
    stmt = select(Notification).where(Notification.user_id == user.id).order_by(Notification.id.desc())
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    return paginate(db, stmt, params, NotificationOut.model_validate)


@router.get("/unread-count", response_model=CountOut)
def unread_count(db: DB, user: CurrentUser) -> CountOut:
    count = db.scalar(select(func.count()).where(Notification.user_id == user.id, Notification.is_read.is_(False)))
    return CountOut(count=count or 0)


@router.post("/{notification_id}/read", status_code=204)
def mark_read(notification_id: int, db: DB, user: CurrentUser) -> None:
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise not_found()
    notification.is_read = True
    db.commit()


@router.post("/read-all", status_code=204)
def mark_all_read(db: DB, user: CurrentUser) -> None:
    db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    db.commit()
