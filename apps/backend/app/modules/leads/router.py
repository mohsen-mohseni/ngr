from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select

from app.core.deps import DB, AdminUser, OptionalUser
from app.core.enums import DegreeLevel, LeadKind, LeadStatus, Locale
from app.core.errors import not_found
from app.core.pagination import page_params, paginate
from app.core.ratelimit import client_ip, enforce
from app.core.schemas import IdResponse, ORMModel, Page, PageParams, TrimmedStr, UTCDateTime
from app.modules.audit.service import record
from app.modules.leads.models import Lead
from app.modules.notifications import service as notifications

router = APIRouter(tags=["leads"])
admin_router = APIRouter(prefix="/admin/leads", tags=["admin: leads"])


class LeadIn(BaseModel):
    kind: LeadKind
    name: TrimmedStr = Field(min_length=2, max_length=200)
    email: EmailStr
    phone: TrimmedStr | None = Field(None, max_length=32)
    subject: TrimmedStr | None = Field(None, max_length=300)
    message: str = Field(min_length=5, max_length=5000)
    target_degree: DegreeLevel | None = None
    field_of_study: TrimmedStr | None = Field(None, max_length=255)
    preferred_contact: TrimmedStr | None = Field(None, max_length=50)
    locale: Locale = Locale.FA
    # Honeypot: real users never fill this hidden field.
    website: str | None = Field(None, max_length=200)


class LeadOut(ORMModel):
    id: int
    kind: str
    status: str
    name: str
    email: str
    phone: str | None
    subject: str | None
    message: str
    target_degree: str | None
    field_of_study: str | None
    preferred_contact: str | None
    locale: str
    admin_note: str | None
    user_id: int | None
    created_at: UTCDateTime


class LeadPatch(BaseModel):
    status: LeadStatus
    admin_note: str | None = Field(None, max_length=5000)


@router.post("/leads", response_model=IdResponse, status_code=201)
def create_lead(
    data: LeadIn, request: Request, db: DB, viewer: OptionalUser, background: BackgroundTasks
) -> IdResponse:
    enforce(request, "leads", limit=5, window_seconds=3600)
    if data.website:
        return IdResponse(id=0)  # silently drop bots
    lead = Lead(
        **data.model_dump(exclude={"website"}),
        user_id=viewer.id if viewer else None,
        ip=client_ip(request),
    )
    db.add(lead)
    db.flush()
    notifications.notify_admins(
        db, "admin_new_lead", {"name": data.name, "kind": data.kind}, link="/admin/leads", background=background
    )
    db.commit()
    return IdResponse(id=lead.id)


@admin_router.get("", response_model=Page[LeadOut])
def admin_list_leads(
    db: DB,
    _: AdminUser,
    kind: LeadKind | None = None,
    status: LeadStatus | None = None,
    params: PageParams = Depends(page_params),
) -> Page[LeadOut]:
    stmt = select(Lead).order_by(Lead.id.desc())
    if kind:
        stmt = stmt.where(Lead.kind == kind)
    if status:
        stmt = stmt.where(Lead.status == status)
    return paginate(db, stmt, params, LeadOut.model_validate)


@admin_router.patch("/{lead_id}", response_model=LeadOut)
def admin_update_lead(lead_id: int, data: LeadPatch, db: DB, user: AdminUser, request: Request) -> Lead:
    lead = db.get(Lead, lead_id)
    if lead is None:
        raise not_found()
    lead.status = data.status
    if data.admin_note is not None:
        lead.admin_note = data.admin_note
    record(db, user, "lead.update", "lead", lead.id, {"status": data.status}, request)
    db.commit()
    return lead
