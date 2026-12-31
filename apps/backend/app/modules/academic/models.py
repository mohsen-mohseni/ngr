from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, IdMixin, TimestampMixin
from app.core.enums import AcceptingStudents, FundingStatus


def _field_link_table(name: str, owner: str) -> Table:
    return Table(
        name,
        Base.metadata,
        Column(f"{owner}_id", BigInteger, ForeignKey(f"{owner}s.id", ondelete="CASCADE"), primary_key=True),
        Column(
            "research_field_id",
            BigInteger,
            ForeignKey("research_fields.id", ondelete="CASCADE"),
            primary_key=True,
            index=True,
        ),
    )


professor_research_fields = _field_link_table("professor_research_fields", "professor")
position_research_fields = _field_link_table("position_research_fields", "position")
program_research_fields = _field_link_table("program_research_fields", "program")


class Country(IdMixin, Base):
    __tablename__ = "countries"

    code: Mapped[str] = mapped_column(String(2), unique=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    name_en: Mapped[str] = mapped_column(String(100))
    name_fa: Mapped[str] = mapped_column(String(100))


class ResearchField(IdMixin, Base):
    __tablename__ = "research_fields"

    parent_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("research_fields.id", ondelete="RESTRICT"), index=True
    )
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    name_en: Mapped[str] = mapped_column(String(150))
    name_fa: Mapped[str] = mapped_column(String(150))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    children: Mapped[list["ResearchField"]] = relationship(order_by="ResearchField.sort_order")


class VerifiableMixin:
    """Data-freshness and publication fields shared by all directory records."""

    is_published: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    source_url: Mapped[str | None] = mapped_column(String(500))
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)
    view_count: Mapped[int] = mapped_column(Integer, default=0)
    note_fa: Mapped[str | None] = mapped_column(Text)


class University(IdMixin, TimestampMixin, VerifiableMixin, Base):
    __tablename__ = "universities"
    __table_args__ = (Index("ft_universities_name", "name", mysql_prefix="FULLTEXT"),)

    slug: Mapped[str] = mapped_column(String(160), unique=True)
    name: Mapped[str] = mapped_column(String(255))
    name_fa: Mapped[str | None] = mapped_column(String(255))
    country_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("countries.id", ondelete="RESTRICT"), index=True)
    city: Mapped[str | None] = mapped_column(String(120))
    website_url: Mapped[str | None] = mapped_column(String(500))
    description: Mapped[str | None] = mapped_column(Text)
    logo_url: Mapped[str | None] = mapped_column(String(500))
    ranking_note: Mapped[str | None] = mapped_column(String(255))

    country: Mapped[Country] = relationship(lazy="joined")
    departments: Mapped[list["Department"]] = relationship(
        back_populates="university", cascade="all, delete-orphan", order_by="Department.name"
    )


class Department(IdMixin, Base):
    __tablename__ = "departments"
    __table_args__ = (UniqueConstraint("university_id", "name"),)

    university_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("universities.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(255))
    website_url: Mapped[str | None] = mapped_column(String(500))

    university: Mapped[University] = relationship(back_populates="departments")


class Professor(IdMixin, TimestampMixin, VerifiableMixin, Base):
    __tablename__ = "professors"
    __table_args__ = (Index("ft_professors_search", "full_name", "bio", mysql_prefix="FULLTEXT"),)

    slug: Mapped[str] = mapped_column(String(160), unique=True)
    full_name: Mapped[str] = mapped_column(String(200))
    title: Mapped[str] = mapped_column(String(32))
    university_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("universities.id", ondelete="RESTRICT"), index=True
    )
    department_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("departments.id", ondelete="SET NULL"), index=True
    )
    bio: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(String(255))
    email_hidden: Mapped[bool] = mapped_column(Boolean, default=False)
    accepting_students: Mapped[str] = mapped_column(String(16), default=AcceptingStudents.UNKNOWN)
    profile_url: Mapped[str | None] = mapped_column(String(500))
    lab_url: Mapped[str | None] = mapped_column(String(500))
    scholar_url: Mapped[str | None] = mapped_column(String(500))
    personal_website_url: Mapped[str | None] = mapped_column(String(500))

    university: Mapped[University] = relationship(lazy="joined")
    department: Mapped[Department | None] = relationship(lazy="joined")
    research_fields: Mapped[list[ResearchField]] = relationship(secondary=professor_research_fields, lazy="selectin")


class Position(IdMixin, TimestampMixin, VerifiableMixin, Base):
    """A concrete (usually PhD) opportunity. Optionally tied to a supervising professor."""

    __tablename__ = "positions"
    __table_args__ = (Index("ft_positions_search", "title", "description", mysql_prefix="FULLTEXT"),)

    slug: Mapped[str] = mapped_column(String(200), unique=True)
    title: Mapped[str] = mapped_column(String(300))
    degree_level: Mapped[str] = mapped_column(String(20), index=True)
    university_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("universities.id", ondelete="RESTRICT"), index=True
    )
    department_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("departments.id", ondelete="SET NULL"))
    professor_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("professors.id", ondelete="SET NULL"), index=True
    )
    description: Mapped[str | None] = mapped_column(Text)
    requirements: Mapped[str | None] = mapped_column(Text)
    funding_status: Mapped[str] = mapped_column(String(20), default=FundingStatus.UNKNOWN, index=True)
    funding_type: Mapped[str | None] = mapped_column(String(20))
    funding_note: Mapped[str | None] = mapped_column(String(500))
    start_date: Mapped[date | None] = mapped_column(Date)
    deadline: Mapped[date | None] = mapped_column(Date, index=True)
    apply_url: Mapped[str | None] = mapped_column(String(500))

    university: Mapped[University] = relationship(lazy="joined")
    department: Mapped[Department | None] = relationship(lazy="joined")
    professor: Mapped[Professor | None] = relationship(lazy="joined")
    research_fields: Mapped[list[ResearchField]] = relationship(secondary=position_research_fields, lazy="selectin")

    @property
    def is_open(self) -> bool:
        return self.deadline is None or self.deadline >= date.today()


class Program(IdMixin, TimestampMixin, VerifiableMixin, Base):
    """A degree program (Master's or PhD) with admission requirements."""

    __tablename__ = "programs"
    __table_args__ = (Index("ft_programs_search", "name", "description", mysql_prefix="FULLTEXT"),)

    slug: Mapped[str] = mapped_column(String(200), unique=True)
    name: Mapped[str] = mapped_column(String(300))
    degree_level: Mapped[str] = mapped_column(String(20), index=True)
    university_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("universities.id", ondelete="RESTRICT"), index=True
    )
    department_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("departments.id", ondelete="SET NULL"))
    description: Mapped[str | None] = mapped_column(Text)
    language_of_instruction: Mapped[str | None] = mapped_column(String(100))
    duration_months: Mapped[int | None] = mapped_column(Integer)
    tuition_note: Mapped[str | None] = mapped_column(String(500))
    tuition_amount: Mapped[int | None] = mapped_column(BigInteger)
    tuition_currency: Mapped[str | None] = mapped_column(String(3))
    scholarship_available: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    intake_note: Mapped[str | None] = mapped_column(String(255))
    next_deadline: Mapped[date | None] = mapped_column(Date, index=True)
    min_gpa_note: Mapped[str | None] = mapped_column(String(255))
    ielts_min: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))
    toefl_min: Mapped[int | None] = mapped_column(Integer)
    gre_required: Mapped[bool | None] = mapped_column(Boolean)
    requirements: Mapped[str | None] = mapped_column(Text)
    apply_url: Mapped[str | None] = mapped_column(String(500))

    university: Mapped[University] = relationship(lazy="joined")
    department: Mapped[Department | None] = relationship(lazy="joined")
    research_fields: Mapped[list[ResearchField]] = relationship(secondary=program_research_fields, lazy="selectin")
