from pydantic import BaseModel, Field

from app.core.enums import ArticleStatus, Locale
from app.core.schemas import ORMModel, TrimmedStr, UTCDateTime


class TranslationRef(BaseModel):
    locale: str
    slug: str


class ArticleSummary(BaseModel):
    id: int
    locale: str
    slug: str
    title: str
    excerpt: str | None
    cover_image_url: str | None
    published_at: UTCDateTime | None
    author_name: str | None
    reading_minutes: int


class ArticleDetail(ArticleSummary):
    body_markdown: str
    seo_title: str | None
    seo_description: str | None
    translations: list[TranslationRef]


class AdminArticleOut(ArticleDetail):
    status: str
    translation_group: str | None
    created_at: UTCDateTime
    updated_at: UTCDateTime


class ArticleIn(BaseModel):
    locale: Locale
    slug: str | None = Field(None, max_length=200)
    translation_group: str | None = Field(None, max_length=36)
    title: TrimmedStr = Field(min_length=3, max_length=300)
    excerpt: str | None = Field(None, max_length=500)
    body_markdown: str = Field(min_length=1)
    cover_image_url: str | None = Field(None, max_length=500)
    status: ArticleStatus = ArticleStatus.DRAFT
    published_at: UTCDateTime | None = None
    seo_title: str | None = Field(None, max_length=255)
    seo_description: str | None = Field(None, max_length=500)


class PageOut(ORMModel):
    slug: str
    title_fa: str
    title_en: str
    body_fa: str
    body_en: str
    seo_description_fa: str | None
    seo_description_en: str | None
    updated_at: UTCDateTime


class AdminPageOut(PageOut):
    id: int
    is_published: bool


class PageIn(BaseModel):
    slug: str = Field(min_length=2, max_length=100, pattern="^[a-z0-9-]+$")
    title_fa: TrimmedStr = Field(min_length=1, max_length=300)
    title_en: TrimmedStr = Field(min_length=1, max_length=300)
    body_fa: str = ""
    body_en: str = ""
    seo_description_fa: str | None = Field(None, max_length=500)
    seo_description_en: str | None = Field(None, max_length=500)
    is_published: bool = True


class FaqOut(ORMModel):
    id: int
    category: str | None
    question_fa: str
    question_en: str
    answer_fa: str
    answer_en: str


class AdminFaqOut(FaqOut):
    sort_order: int
    is_published: bool


class FaqIn(BaseModel):
    category: str | None = Field(None, max_length=100)
    question_fa: TrimmedStr = Field(min_length=3, max_length=500)
    question_en: TrimmedStr = Field(min_length=3, max_length=500)
    answer_fa: str = Field(min_length=1)
    answer_en: str = Field(min_length=1)
    sort_order: int = 0
    is_published: bool = True


class TestimonialOut(BaseModel):
    __test__ = False

    id: int
    display_name: str
    rating: int
    comment: str
    locale: str
    service_name_fa: str | None
    service_name_en: str | None
    created_at: UTCDateTime
