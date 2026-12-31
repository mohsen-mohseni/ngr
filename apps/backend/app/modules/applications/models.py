from datetime import date, datetime

from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, IdMixin, TimestampMixin
from app.core.enums import ApplicationStatus, ContactChannel, ContactStatus
from app.modules.academic.models import Position, Professor, Program, University


class Application(IdMixin, TimestampMixin, Base):
    __tablename__ = "applications"

    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(300))
    degree_level: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default=ApplicationStatus.RESEARCHING, index=True)
    university_name: Mapped[str | None] = mapped_column(String(300))
    country_code: Mapped[str | None] = mapped_column(String(2))
    university_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("universities.id", ondelete="SET NULL"))
    program_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("programs.id", ondelete="SET NULL"))
    position_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("positions.id", ondelete="SET NULL"))
    professor_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("professors.id", ondelete="SET NULL"))
    deadline: Mapped[date | None] = mapped_column(Date, index=True)
    submitted_at: Mapped[date | None] = mapped_column(Date)
    interview_at: Mapped[datetime | None] = mapped_column(DateTime)
    decision_at: Mapped[date | None] = mapped_column(Date)
    funding_status: Mapped[str | None] = mapped_column(String(20))
    funding_note: Mapped[str | None] = mapped_column(String(500))
    portal_url: Mapped[str | None] = mapped_column(String(500))
    notes: Mapped[str | None] = mapped_column(Text)
    priority: Mapped[int] = mapped_column(Integer, default=2)

    university: Mapped[University | None] = relationship(lazy="joined")
    program: Mapped[Program | None] = relationship(lazy="joined")
    position: Mapped[Position | None] = relationship(lazy="joined")
    professor: Mapped[Professor | None] = relationship(lazy="joined")
    checklist: Mapped[list["ChecklistItem"]] = relationship(
        cascade="all, delete-orphan", order_by="ChecklistItem.sort_order", lazy="selectin"
    )
    contacts: Mapped[list["SupervisorContact"]] = relationship(
        cascade="all, delete-orphan", order_by="SupervisorContact.id", lazy="selectin"
    )


class ChecklistItem(IdMixin, Base):
    __tablename__ = "application_checklist_items"

    application_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    label: Mapped[str] = mapped_column(String(300))
    is_done: Mapped[bool] = mapped_column(Boolean, default=False)
    due_date: Mapped[date | None] = mapped_column(Date)
    document_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("documents.id", ondelete="SET NULL"))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class SupervisorContact(IdMixin, TimestampMixin, Base):
    __tablename__ = "supervisor_contacts"

    application_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    professor_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("professors.id", ondelete="SET NULL"))
    contact_name: Mapped[str | None] = mapped_column(String(200))
    contact_email: Mapped[str | None] = mapped_column(String(255))
    channel: Mapped[str] = mapped_column(String(16), default=ContactChannel.EMAIL)
    subject: Mapped[str | None] = mapped_column(String(300))
    body: Mapped[str | None] = mapped_column(Text)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(16), default=ContactStatus.DRAFT)
    follow_up_at: Mapped[date | None] = mapped_column(Date)
    reply_summary: Mapped[str | None] = mapped_column(Text)

    professor: Mapped[Professor | None] = relationship(lazy="joined")
