from datetime import date

from sqlalchemy import JSON, BigInteger, Boolean, Date, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, TimestampMixin


class StudentProfile(TimestampMixin, Base):
    __tablename__ = "student_profiles"

    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    country_of_residence: Mapped[str | None] = mapped_column(String(2))
    city: Mapped[str | None] = mapped_column(String(120))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    target_degree: Mapped[str | None] = mapped_column(String(20))
    target_countries: Mapped[list[str]] = mapped_column(JSON, default=list)
    target_intake: Mapped[str | None] = mapped_column(String(50))
    research_interests: Mapped[str | None] = mapped_column(Text)
    career_goals: Mapped[str | None] = mapped_column(Text)
    linkedin_url: Mapped[str | None] = mapped_column(String(500))
    website_url: Mapped[str | None] = mapped_column(String(500))
    cv_document_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("documents.id", ondelete="SET NULL", use_alter=True)
    )


class Education(IdMixin, TimestampMixin, Base):
    __tablename__ = "educations"

    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    degree_level: Mapped[str] = mapped_column(String(20))
    institution: Mapped[str] = mapped_column(String(255))
    country_code: Mapped[str | None] = mapped_column(String(2))
    field_of_study: Mapped[str] = mapped_column(String(255))
    gpa: Mapped[str | None] = mapped_column(String(20))
    gpa_scale: Mapped[str | None] = mapped_column(String(20))
    start_year: Mapped[int | None] = mapped_column(Integer)
    end_year: Mapped[int | None] = mapped_column(Integer)
    is_current: Mapped[bool] = mapped_column(Boolean, default=False)
    thesis_title: Mapped[str | None] = mapped_column(String(500))


class TestScore(IdMixin, TimestampMixin, Base):
    __tablename__ = "test_scores"
    __test__ = False  # not a pytest class

    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    test: Mapped[str] = mapped_column(String(20))
    overall: Mapped[str] = mapped_column(String(20))
    sub_scores: Mapped[dict[str, str] | None] = mapped_column(JSON)
    test_date: Mapped[date | None] = mapped_column(Date)
    is_planned: Mapped[bool] = mapped_column(Boolean, default=False)
