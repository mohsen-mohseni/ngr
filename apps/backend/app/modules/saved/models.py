from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, IdMixin, utcnow
from app.modules.academic.models import Position, Professor, Program


class SavedItem(IdMixin, Base):
    """A student's shortlist entry. Exactly one of the three targets is set (real FKs, no polymorphic id).

    The "exactly one" rule is enforced by the API schema: MySQL forbids CHECK constraints on columns that
    have ON DELETE CASCADE foreign-key actions."""

    __tablename__ = "saved_items"
    __table_args__ = (
        UniqueConstraint("user_id", "professor_id"),
        UniqueConstraint("user_id", "position_id"),
        UniqueConstraint("user_id", "program_id"),
    )

    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    professor_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("professors.id", ondelete="CASCADE"))
    position_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("positions.id", ondelete="CASCADE"))
    program_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("programs.id", ondelete="CASCADE"))
    note: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    professor: Mapped[Professor | None] = relationship(lazy="joined")
    position: Mapped[Position | None] = relationship(lazy="joined")
    program: Mapped[Program | None] = relationship(lazy="joined")
