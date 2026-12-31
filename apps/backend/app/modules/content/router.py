import math
import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.deps import DB, AdminUser
from app.core.enums import ArticleStatus, Locale
from app.core.errors import field_error, not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Page, PageParams
from app.core.text import search_condition, unique_slug
from app.modules.audit.service import record
from app.modules.content.models import Article, Faq
from app.modules.content.models import Page as CmsPage
from app.modules.content.schemas import (
    AdminArticleOut,
    AdminFaqOut,
    AdminPageOut,
    ArticleDetail,
    ArticleIn,
    ArticleSummary,
    FaqIn,
    FaqOut,
    PageIn,
    PageOut,
    TestimonialOut,
    TranslationRef,
)
from app.modules.orders.models import OrderItem, Review

router = APIRouter(tags=["content"])
admin_router = APIRouter(prefix="/admin", tags=["admin: content"])

WORDS_PER_MINUTE = 200


def _summary_data(article: Article) -> dict[str, object]:
    words = len(article.body_markdown.split())
    return {
        "id": article.id,
        "locale": article.locale,
        "slug": article.slug,
        "title": article.title,
        "excerpt": article.excerpt,
        "cover_image_url": article.cover_image_url,
        "published_at": article.published_at,
        "author_name": article.author.full_name if article.author else None,
        "reading_minutes": max(1, math.ceil(words / WORDS_PER_MINUTE)),
    }


def _translations(db: Session, article: Article, published_only: bool) -> list[TranslationRef]:
    if not article.translation_group:
        return []
    stmt = select(Article.locale, Article.slug).where(
        Article.translation_group == article.translation_group, Article.id != article.id
    )
    if published_only:
        stmt = stmt.where(Article.status == ArticleStatus.PUBLISHED, Article.published_at <= utcnow())
    return [TranslationRef(locale=loc, slug=slug) for loc, slug in db.execute(stmt)]


def _detail_data(db: Session, article: Article, published_only: bool) -> dict[str, object]:
    return {
        **_summary_data(article),
        "body_markdown": article.body_markdown,
        "seo_title": article.seo_title,
        "seo_description": article.seo_description,
        "translations": _translations(db, article, published_only),
    }


def _published() -> list[object]:
    return [Article.status == ArticleStatus.PUBLISHED, Article.published_at <= utcnow()]


# ---------------------------------------------------------------- public


@router.get("/articles", response_model=Page[ArticleSummary])
def list_articles(
    db: DB,
    locale: Locale = Locale.FA,
    q: str | None = Query(None, max_length=100),
    params: PageParams = Depends(page_params),
) -> Page[ArticleSummary]:
    stmt = select(Article).where(Article.locale == locale, *_published()).order_by(Article.published_at.desc())
    if q:
        stmt = stmt.where(search_condition(db, [Article.title, Article.excerpt], q))
    return paginate(db, stmt, params, lambda a: ArticleSummary.model_validate(_summary_data(a)))


@router.get("/articles/{locale}/{slug}", response_model=ArticleDetail)
def get_article(locale: Locale, slug: str, db: DB) -> ArticleDetail:
    article = db.scalar(select(Article).where(Article.locale == locale, Article.slug == slug, *_published()))
    if article is None:
        raise not_found()
    return ArticleDetail.model_validate(_detail_data(db, article, published_only=True))


@router.get("/pages/{slug}", response_model=PageOut)
def get_page(slug: str, db: DB) -> CmsPage:
    page = db.scalar(select(CmsPage).where(CmsPage.slug == slug, CmsPage.is_published.is_(True)))
    if page is None:
        raise not_found()
    return page


@router.get("/faqs", response_model=list[FaqOut])
def list_faqs(db: DB) -> list[Faq]:
    return list(db.scalars(select(Faq).where(Faq.is_published.is_(True)).order_by(Faq.sort_order, Faq.id)))


@router.get("/testimonials", response_model=list[TestimonialOut])
def list_testimonials(db: DB, locale: Locale | None = None) -> list[TestimonialOut]:
    stmt = select(Review).where(Review.is_published.is_(True)).order_by(Review.id.desc()).limit(30)
    if locale:
        stmt = stmt.where(Review.locale == locale)
    result = []
    for review in db.scalars(stmt):
        item: OrderItem = review.order_item
        result.append(
            TestimonialOut(
                id=review.id,
                display_name=review.display_name,
                rating=review.rating,
                comment=review.comment,
                locale=review.locale,
                service_name_fa=item.title_fa,
                service_name_en=item.title_en,
                created_at=review.created_at,
            )
        )
    return result


# ---------------------------------------------------------------- admin: articles


def _admin_article(db: Session, article: Article) -> AdminArticleOut:
    return AdminArticleOut.model_validate(
        {
            **_detail_data(db, article, published_only=False),
            "status": article.status,
            "translation_group": article.translation_group,
            "created_at": article.created_at,
            "updated_at": article.updated_at,
        }
    )


def _save_article(db: Session, data: ArticleIn, article: Article, author_id: int) -> None:
    for key, value in data.model_dump(exclude={"slug"}).items():
        setattr(article, key, value)
    same_locale = Article.locale == data.locale
    if data.slug:
        clash = db.scalar(
            select(Article.id).where(same_locale, Article.slug == data.slug, Article.id != (article.id or 0))
        )
        if clash:
            raise field_error("slug", "slug_taken", 409)
        article.slug = data.slug
    elif not article.slug:
        article.slug = unique_slug(db, Article.slug, data.title, exclude_id=article.id, extra_filter=same_locale)
    if data.status == ArticleStatus.PUBLISHED and article.published_at is None:
        article.published_at = utcnow()
    if article.author_id is None:
        article.author_id = author_id
    article.translation_group = data.translation_group or article.translation_group or str(uuid.uuid4())
    db.add(article)
    db.flush()


@admin_router.get("/articles", response_model=Page[AdminArticleOut])
def admin_list_articles(
    db: DB,
    _: AdminUser,
    locale: Locale | None = None,
    q: str | None = None,
    params: PageParams = Depends(page_params),
) -> Page[AdminArticleOut]:
    stmt = select(Article).order_by(Article.id.desc())
    if locale:
        stmt = stmt.where(Article.locale == locale)
    if q:
        stmt = stmt.where(or_(Article.title.ilike(f"%{q}%"), Article.slug.ilike(f"%{q}%")))
    return paginate(db, stmt, params, lambda a: _admin_article(db, a))


@admin_router.get("/articles/{article_id}", response_model=AdminArticleOut)
def admin_get_article(article_id: int, db: DB, _: AdminUser) -> AdminArticleOut:
    article = db.get(Article, article_id)
    if article is None:
        raise not_found()
    return _admin_article(db, article)


@admin_router.post("/articles", response_model=AdminArticleOut, status_code=201)
def admin_create_article(data: ArticleIn, db: DB, user: AdminUser, request: Request) -> AdminArticleOut:
    article = Article()
    _save_article(db, data, article, user.id)
    record(db, user, "article.create", "article", article.id, {"title": data.title}, request)
    db.commit()
    return _admin_article(db, article)


@admin_router.put("/articles/{article_id}", response_model=AdminArticleOut)
def admin_update_article(
    article_id: int, data: ArticleIn, db: DB, user: AdminUser, request: Request
) -> AdminArticleOut:
    article = db.get(Article, article_id)
    if article is None:
        raise not_found()
    _save_article(db, data, article, user.id)
    record(db, user, "article.update", "article", article.id, {"title": data.title, "status": data.status}, request)
    db.commit()
    return _admin_article(db, article)


@admin_router.delete("/articles/{article_id}", status_code=204)
def admin_delete_article(article_id: int, db: DB, user: AdminUser, request: Request) -> None:
    article = db.get(Article, article_id)
    if article is None:
        raise not_found()
    db.delete(article)
    record(db, user, "article.delete", "article", article_id, {"title": article.title}, request)
    db.commit()


# ---------------------------------------------------------------- admin: pages


@admin_router.get("/pages", response_model=list[AdminPageOut])
def admin_list_pages(db: DB, _: AdminUser) -> list[CmsPage]:
    return list(db.scalars(select(CmsPage).order_by(CmsPage.slug)))


@admin_router.get("/pages/{page_id}", response_model=AdminPageOut)
def admin_get_page(page_id: int, db: DB, _: AdminUser) -> CmsPage:
    page = db.get(CmsPage, page_id)
    if page is None:
        raise not_found()
    return page


def _save_page(db: Session, data: PageIn, page: CmsPage) -> None:
    clash = db.scalar(select(CmsPage.id).where(CmsPage.slug == data.slug, CmsPage.id != (page.id or 0)))
    if clash:
        raise field_error("slug", "slug_taken", 409)
    for key, value in data.model_dump().items():
        setattr(page, key, value)
    db.add(page)
    db.flush()


@admin_router.post("/pages", response_model=AdminPageOut, status_code=201)
def admin_create_page(data: PageIn, db: DB, user: AdminUser, request: Request) -> CmsPage:
    page = CmsPage()
    _save_page(db, data, page)
    record(db, user, "page.create", "page", page.id, {"slug": data.slug}, request)
    db.commit()
    return page


@admin_router.put("/pages/{page_id}", response_model=AdminPageOut)
def admin_update_page(page_id: int, data: PageIn, db: DB, user: AdminUser, request: Request) -> CmsPage:
    page = db.get(CmsPage, page_id)
    if page is None:
        raise not_found()
    _save_page(db, data, page)
    record(db, user, "page.update", "page", page.id, {"slug": data.slug}, request)
    db.commit()
    return page


@admin_router.delete("/pages/{page_id}", status_code=204)
def admin_delete_page(page_id: int, db: DB, user: AdminUser, request: Request) -> None:
    page = db.get(CmsPage, page_id)
    if page is None:
        raise not_found()
    db.delete(page)
    record(db, user, "page.delete", "page", page_id, {"slug": page.slug}, request)
    db.commit()


# ---------------------------------------------------------------- admin: FAQ


@admin_router.get("/faqs", response_model=list[AdminFaqOut])
def admin_list_faqs(db: DB, _: AdminUser) -> list[Faq]:
    return list(db.scalars(select(Faq).order_by(Faq.sort_order, Faq.id)))


@admin_router.post("/faqs", response_model=AdminFaqOut, status_code=201)
def admin_create_faq(data: FaqIn, db: DB, user: AdminUser, request: Request) -> Faq:
    faq = Faq(**data.model_dump())
    db.add(faq)
    db.flush()
    record(db, user, "faq.create", "faq", faq.id, None, request)
    db.commit()
    return faq


@admin_router.put("/faqs/{faq_id}", response_model=AdminFaqOut)
def admin_update_faq(faq_id: int, data: FaqIn, db: DB, user: AdminUser, request: Request) -> Faq:
    faq = db.get(Faq, faq_id)
    if faq is None:
        raise not_found()
    for key, value in data.model_dump().items():
        setattr(faq, key, value)
    record(db, user, "faq.update", "faq", faq.id, None, request)
    db.commit()
    return faq


@admin_router.delete("/faqs/{faq_id}", status_code=204)
def admin_delete_faq(faq_id: int, db: DB, user: AdminUser, request: Request) -> None:
    faq = db.get(Faq, faq_id)
    if faq is None:
        raise not_found()
    db.delete(faq)
    record(db, user, "faq.delete", "faq", faq_id, None, request)
    db.commit()
