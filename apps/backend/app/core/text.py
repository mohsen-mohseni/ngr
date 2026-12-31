import re
import unicodedata
from typing import Any

from sqlalchemy import ColumnElement, or_, select, text
from sqlalchemy.orm import InstrumentedAttribute, Session

_SLUG_STRIP = re.compile(r"[^\w\s-]", re.UNICODE)
_SLUG_SPACES = re.compile(r"[-\s_]+", re.UNICODE)
_BOOLEAN_OPERATORS = re.compile(r"[+\-<>()~*\"@]")


def slugify(value: str, max_length: int = 120) -> str:
    """Unicode-aware slug: keeps Persian letters (good for Persian SEO), lowercases Latin."""
    value = unicodedata.normalize("NFKC", value).replace("\u200c", "-").strip().lower()
    value = _SLUG_STRIP.sub("", value)
    value = _SLUG_SPACES.sub("-", value).strip("-")
    return value[:max_length].strip("-") or "item"


def unique_slug(
    db: Session,
    column: InstrumentedAttribute[str],
    source: str,
    *,
    exclude_id: int | None = None,
    extra_filter: ColumnElement[bool] | None = None,
) -> str:
    base = slugify(source)
    model: Any = column.class_
    candidate, n = base, 1
    while True:
        stmt = select(model.id).where(column == candidate)
        if exclude_id is not None:
            stmt = stmt.where(model.id != exclude_id)
        if extra_filter is not None:
            stmt = stmt.where(extra_filter)
        if db.scalar(stmt.limit(1)) is None:
            return candidate
        n += 1
        candidate = f"{base}-{n}"


def search_condition(db: Session, columns: list[InstrumentedAttribute[Any]], query: str) -> ColumnElement[bool]:
    """Full-text search on MySQL (FULLTEXT index over exactly these columns must exist);
    LIKE fallback on other dialects (tests)."""
    query = query.strip()
    if db.get_bind().dialect.name == "mysql":
        terms = [t for t in _BOOLEAN_OPERATORS.sub(" ", query).split() if t]
        boolean_query = " ".join(f"+{t}*" for t in terms) or query
        cols = ", ".join(f"{c.class_.__tablename__}.{c.key}" for c in columns)
        return text(f"MATCH ({cols}) AGAINST (:fts_q IN BOOLEAN MODE)").bindparams(fts_q=boolean_query)  # noqa: S608
    pattern = f"%{query}%"
    return or_(*[c.ilike(pattern) for c in columns])
