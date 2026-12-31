from typing import Annotated, Any

from fastapi import APIRouter, File, Request, UploadFile
from pydantic import BaseModel, EmailStr, Field, HttpUrl
from sqlalchemy import select

from app.core import storage
from app.core.db import utcnow
from app.core.deps import DB, AdminUser
from app.core.enums import ArticleStatus, Currency, Role
from app.core.errors import field_error
from app.core.schemas import UTCDateTime
from app.modules.academic.models import Position, Professor, Program, University
from app.modules.audit.service import record
from app.modules.auth.models import User
from app.modules.catalog.models import Service
from app.modules.content.models import Article
from app.modules.content.models import Page as CmsPage
from app.modules.settings import service

router = APIRouter(tags=["site"])
admin_router = APIRouter(prefix="/admin", tags=["admin: settings"])


class PublicSettings(BaseModel):
    brand_name_fa: str
    brand_name_en: str
    contact_email: str | None
    contact_phone: str | None
    telegram_url: str | None
    whatsapp_url: str | None
    instagram_url: str | None
    linkedin_url: str | None
    address_fa: str | None
    address_en: str | None


class SettingsIn(BaseModel):
    brand_name_fa: str = Field(min_length=1, max_length=100)
    brand_name_en: str = Field(min_length=1, max_length=100)
    contact_email: EmailStr | None = None
    contact_phone: str | None = Field(None, max_length=32)
    telegram_url: HttpUrl | None = None
    whatsapp_url: HttpUrl | None = None
    instagram_url: HttpUrl | None = None
    linkedin_url: HttpUrl | None = None
    address_fa: str | None = Field(None, max_length=500)
    address_en: str | None = Field(None, max_length=500)
    default_mentor_id: int | None = None
    payment_instructions_irr_fa: str | None = Field(None, max_length=5000)
    payment_instructions_irr_en: str | None = Field(None, max_length=5000)
    payment_instructions_eur_fa: str | None = Field(None, max_length=5000)
    payment_instructions_eur_en: str | None = Field(None, max_length=5000)
    order_expiry_hours: int = Field(48, ge=1, le=720)
    auto_confirm_days: int = Field(7, ge=1, le=60)
    terms_version: str = Field("1.0", min_length=1, max_length=20)


class SettingsOut(SettingsIn):
    pass


class PaymentInstructions(BaseModel):
    instructions_fa: str | None
    instructions_en: str | None


class SitemapEntry(BaseModel):
    slug: str
    updated_at: UTCDateTime


class LocalizedSitemapEntry(SitemapEntry):
    locale: str


class Sitemap(BaseModel):
    articles: list[LocalizedSitemapEntry]
    pages: list[SitemapEntry]
    services: list[SitemapEntry]
    universities: list[SitemapEntry]
    professors: list[SitemapEntry]
    positions: list[SitemapEntry]
    programs: list[SitemapEntry]


class MediaOut(BaseModel):
    url: str


@router.get("/public/settings", response_model=PublicSettings)
def public_settings(db: DB) -> dict[str, Any]:
    values = service.get_all(db)
    return {k: values[k] for k in service.PUBLIC_KEYS}


@router.get("/public/payment-instructions", response_model=PaymentInstructions)
def payment_instructions(db: DB, currency: Currency) -> PaymentInstructions:
    values = service.get_all(db)
    suffix = currency.lower()
    return PaymentInstructions(
        instructions_fa=values[f"payment_instructions_{suffix}_fa"],
        instructions_en=values[f"payment_instructions_{suffix}_en"],
    )


def _entries(db: DB, stmt: Any) -> list[SitemapEntry]:
    return [SitemapEntry(slug=slug, updated_at=updated) for slug, updated in db.execute(stmt)]


@router.get("/public/sitemap", response_model=Sitemap)
def sitemap(db: DB) -> Sitemap:
    published_university = University.is_published.is_(True)
    articles = db.execute(
        select(Article.locale, Article.slug, Article.updated_at).where(
            Article.status == ArticleStatus.PUBLISHED, Article.published_at <= utcnow()
        )
    )
    return Sitemap(
        articles=[LocalizedSitemapEntry(locale=loc, slug=slug, updated_at=upd) for loc, slug, upd in articles],
        pages=_entries(db, select(CmsPage.slug, CmsPage.updated_at).where(CmsPage.is_published.is_(True))),
        services=_entries(db, select(Service.slug, Service.updated_at).where(Service.is_active.is_(True))),
        universities=_entries(db, select(University.slug, University.updated_at).where(published_university)),
        professors=_entries(
            db,
            select(Professor.slug, Professor.updated_at)
            .join(University)
            .where(Professor.is_published.is_(True), published_university),
        ),
        positions=_entries(
            db,
            select(Position.slug, Position.updated_at)
            .join(University)
            .where(Position.is_published.is_(True), published_university),
        ),
        programs=_entries(
            db,
            select(Program.slug, Program.updated_at)
            .join(University)
            .where(Program.is_published.is_(True), published_university),
        ),
    )


@admin_router.get("/settings", response_model=SettingsOut)
def get_settings_admin(db: DB, _: AdminUser) -> dict[str, Any]:
    return service.get_all(db)


@admin_router.put("/settings", response_model=SettingsOut)
def update_settings(data: SettingsIn, db: DB, user: AdminUser, request: Request) -> dict[str, Any]:
    if data.default_mentor_id is not None:
        mentor = db.get(User, data.default_mentor_id)
        if mentor is None or not mentor.has_role(Role.MENTOR):
            raise field_error("default_mentor_id", "invalid")
    values = service.update(db, data.model_dump(mode="json"))
    record(db, user, "settings.update", "settings", None, data.model_dump(mode="json"), request)
    db.commit()
    return values


@admin_router.post("/media", response_model=MediaOut, status_code=201)
def upload_media(db: DB, user: AdminUser, request: Request, file: Annotated[UploadFile, File()]) -> MediaOut:
    url = storage.save_public_image(file)
    record(db, user, "media.upload", "media", None, {"url": url}, request)
    db.commit()
    return MediaOut(url=url)
