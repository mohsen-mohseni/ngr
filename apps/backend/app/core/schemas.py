"""Shared Pydantic building blocks."""

from datetime import UTC, datetime
from typing import Annotated, Generic, TypeVar

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, PlainSerializer


def to_naive_utc(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(UTC).replace(tzinfo=None)
    return value


def _serialize_utc(value: datetime) -> str:
    return value.replace(tzinfo=UTC).isoformat().replace("+00:00", "Z")


# Accepts any ISO datetime (converted to naive UTC for storage) and renders as ISO-8601 with `Z`.
UTCDateTime = Annotated[datetime, AfterValidator(to_naive_utc), PlainSerializer(_serialize_utc, return_type=str)]


def _strip(value: str) -> str:
    return value.strip()


TrimmedStr = Annotated[str, AfterValidator(_strip)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Money(BaseModel):
    amount: int
    currency: str


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class PageParams(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class IdResponse(BaseModel):
    id: int
