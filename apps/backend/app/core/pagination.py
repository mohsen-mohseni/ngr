from collections.abc import Callable, Sequence
from typing import Any, TypeVar

from fastapi import Query
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.core.schemas import Page, PageParams

T = TypeVar("T")


def page_params(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)) -> PageParams:
    return PageParams(page=page, page_size=page_size)


def paginate(
    db: Session,
    stmt: Select[Any],
    params: PageParams,
    transform: Callable[[Any], T],
    *,
    unique: bool = False,
) -> Page[T]:
    count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())
    total = db.scalar(count_stmt) or 0
    result = db.scalars(stmt.limit(params.page_size).offset(params.offset))
    rows: Sequence[Any] = result.unique().all() if unique else result.all()
    return Page(items=[transform(r) for r in rows], total=total, page=params.page, page_size=params.page_size)
