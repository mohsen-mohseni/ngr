from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, IdMixin, TimestampMixin
from app.core.enums import ArticleStatus
from app.modules.auth.models import User

LongText = Text().with_variant(mysql.MEDIUMTEXT(), "mysql")


class Article(IdMixin, TimestampMixin, Base):
    """One article in one language. Equivalent articles in other languages share `translation_group`,
    so Persian content can be written natively instead of being a forced 1:1 translation."""

    __tablename__ = "articles"
    __table_args__ = (
        UniqueConstraint("locale", "slug"),
        Index("ix_articles_listing", "locale", "status", "published_at"),
        Index("ft_articles_search", "title", "excerpt", mysql_prefix="FULLTEXT"),
    )

    locale: Mapped[str] = mapped_column(String(5))
    slug: Mapped[str] = mapped_column(String(200))
    translation_group: Mapped[str | None] = mapped_column(String(36), index=True)
    title: Mapped[str] = mapped_column(String(300))
    excerpt: Mapped[str | None] = mapped_column(String(500))
    body_markdown: Mapped[str] = mapped_column(LongText)
    cover_image_url: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(16), default=ArticleStatus.DRAFT)
    published_at: Mapped[datetime | None] = mapped_column(DateTime)
    author_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"))
    seo_title: Mapped[str | None] = mapped_column(String(255))
    seo_description: Mapped[str | None] = mapped_column(String(500))

    author: Mapped[User | None] = relationship(lazy="joined")


class Page(IdMixin, TimestampMixin, Base):
    """Editable static pages: about, terms, privacy, refund-policy, ..."""

    __tablename__ = "pages"

    slug: Mapped[str] = mapped_column(String(100), unique=True)
    title_fa: Mapped[str] = mapped_column(String(300))
    title_en: Mapped[str] = mapped_column(String(300))
    body_fa: Mapped[str] = mapped_column(LongText, default="")
    body_en: Mapped[str] = mapped_column(LongText, default="")
    seo_description_fa: Mapped[str | None] = mapped_column(String(500))
    seo_description_en: Mapped[str | None] = mapped_column(String(500))
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)


class Faq(IdMixin, TimestampMixin, Base):
    __tablename__ = "faqs"

    category: Mapped[str | None] = mapped_column(String(100))
    question_fa: Mapped[str] = mapped_column(String(500))
    question_en: Mapped[str] = mapped_column(String(500))
    answer_fa: Mapped[str] = mapped_column(Text)
    answer_en: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
