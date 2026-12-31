from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.core.enums import Locale
from app.core.schemas import ORMModel, TrimmedStr, UTCDateTime


def _password_rules(value: str) -> str:
    if len(value) < 8:
        raise ValueError("password_too_short")
    if len(value.encode("utf-8")) > 72:
        raise ValueError("password_too_long")
    if value.isdigit() or value.isalpha():
        raise ValueError("password_too_weak")
    return value


class UserOut(ORMModel):
    id: int
    email: str
    full_name: str
    phone: str | None
    locale: str
    roles: list[str]
    email_verified: bool
    is_active: bool
    created_at: UTCDateTime


class RegisterIn(BaseModel):
    email: EmailStr
    password: str
    full_name: TrimmedStr = Field(min_length=2, max_length=200)
    phone: TrimmedStr | None = Field(None, max_length=32)
    locale: Locale = Locale.FA
    accept_terms: Literal[True]

    _pw = field_validator("password")(_password_rules)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=200)


class RefreshIn(BaseModel):
    refresh_token: str | None = None


class AuthOut(BaseModel):
    user: UserOut
    access_token: str
    token_type: str = "bearer"  # noqa: S105


class TokenIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)


class EmailIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str

    _pw = field_validator("password")(_password_rules)


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str

    _pw = field_validator("new_password")(_password_rules)


class UpdateMeIn(BaseModel):
    full_name: TrimmedStr | None = Field(None, min_length=2, max_length=200)
    phone: TrimmedStr | None = Field(None, max_length=32)
    locale: Locale | None = None


class DeletionRequestIn(BaseModel):
    reason: str | None = Field(None, max_length=2000)
