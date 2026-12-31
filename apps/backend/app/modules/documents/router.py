from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import or_, select

from app.core import storage
from app.core.deps import DB, CurrentUser
from app.core.enums import DocumentKind
from app.core.schemas import ORMModel, UTCDateTime
from app.modules.documents import service
from app.modules.documents.models import Document
from app.modules.orders.access import get_accessible_order

router = APIRouter(prefix="/documents", tags=["documents"])


class UploaderOut(BaseModel):
    id: int
    full_name: str


class DocumentOut(ORMModel):
    id: int
    title: str
    kind: str
    original_filename: str
    content_type: str
    size_bytes: int
    owner_id: int
    uploaded_by: UploaderOut
    order_id: int | None
    order_item_id: int | None
    created_at: UTCDateTime


@router.get("", response_model=list[DocumentOut])
def list_documents(db: DB, user: CurrentUser, order_id: int | None = None) -> list[Document]:
    stmt = select(Document).order_by(Document.id.desc())
    if order_id is not None:
        get_accessible_order(db, user, order_id)
        stmt = stmt.where(Document.order_id == order_id)
    else:
        stmt = stmt.where(or_(Document.owner_id == user.id, Document.uploaded_by_id == user.id))
    return list(db.scalars(stmt.limit(500)))


@router.post("", response_model=DocumentOut, status_code=201)
def upload_document(
    db: DB,
    user: CurrentUser,
    file: Annotated[UploadFile, File()],
    title: Annotated[str, Form(max_length=255)] = "",
    kind: Annotated[DocumentKind, Form()] = DocumentKind.OTHER,
    order_id: Annotated[int | None, Form()] = None,
    order_item_id: Annotated[int | None, Form()] = None,
    owner_id: Annotated[int | None, Form()] = None,
) -> Document:
    document = service.upload(
        db,
        user,
        file,
        title=title.strip(),
        kind=kind,
        order_id=order_id,
        order_item_id=order_item_id,
        owner_id=owner_id,
    )
    db.commit()
    return document


@router.get("/{document_id}/download")
def download_document(document_id: int, db: DB, user: CurrentUser) -> FileResponse:
    document = service.get_viewable(db, user, document_id)
    return FileResponse(
        storage.private_path(document.storage_key),
        media_type=document.content_type,
        filename=document.original_filename,
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: int, db: DB, user: CurrentUser) -> None:
    document = service.get_viewable(db, user, document_id)
    service.delete(db, user, document)
