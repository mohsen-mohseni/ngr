from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.core import storage
from app.core.enums import DocumentKind
from app.core.errors import AppError, forbidden, not_found
from app.modules.auth.models import User
from app.modules.documents.models import Document
from app.modules.orders.access import get_accessible_order, is_assigned_mentor
from app.modules.orders.models import Order, OrderItem


def can_view(db: Session, user: User, document: Document) -> bool:
    if user.is_admin or document.owner_id == user.id or document.uploaded_by_id == user.id:
        return True
    if document.order_id is not None:
        order = db.get(Order, document.order_id)
        if order is not None and order.mentor_id == user.id:
            return True
    return is_assigned_mentor(db, user.id, document.owner_id)


def get_viewable(db: Session, user: User, document_id: int) -> Document:
    document = db.get(Document, document_id)
    if document is None or not can_view(db, user, document):
        raise not_found()
    return document


def upload(
    db: Session,
    user: User,
    file: UploadFile,
    *,
    title: str,
    kind: DocumentKind,
    order_id: int | None = None,
    order_item_id: int | None = None,
    owner_id: int | None = None,
) -> Document:
    order: Order | None = None
    if order_id is not None:
        order = get_accessible_order(db, user, order_id)
    if order_item_id is not None:
        item = db.get(OrderItem, order_item_id)
        if item is None or order is None or item.order_id != order.id:
            raise AppError("validation_error", 422, [{"field": "order_item_id", "code": "invalid", "message": ""}])

    if order is not None:
        owner = order.student_id
    elif user.is_admin and owner_id is not None:
        owner = owner_id
    else:
        owner = user.id
    if owner != user.id and not user.is_admin and (order is None or order.mentor_id != user.id):
        raise forbidden()

    stored = storage.save_private(file)
    document = Document(
        owner_id=owner,
        uploaded_by_id=user.id,
        order_id=order.id if order else None,
        order_item_id=order_item_id,
        title=title or stored.original_filename,
        kind=kind,
        storage_key=stored.key,
        original_filename=stored.original_filename,
        content_type=stored.content_type,
        size_bytes=stored.size_bytes,
    )
    db.add(document)
    db.flush()
    return document


def delete_document_file(document: Document) -> None:
    storage.delete_private(document.storage_key)


def delete(db: Session, user: User, document: Document) -> None:
    """Deletes the row and commits, then removes the file (a failed commit must not lose the file)."""
    if not (user.is_admin or document.uploaded_by_id == user.id):
        raise forbidden()
    db.delete(document)
    db.commit()
    delete_document_file(document)
