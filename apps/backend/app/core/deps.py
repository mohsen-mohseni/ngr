from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.enums import Locale, Role
from app.core.errors import AppError
from app.core.i18n import pick_locale
from app.core.security import constant_time_equals, decode_access_token
from app.modules.auth.models import User

ACCESS_COOKIE = "access_token"
REFRESH_COOKIE = "refresh_token"
CSRF_COOKIE = "csrf_token"
CSRF_HEADER = "x-csrf-token"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

DB = Annotated[Session, Depends(get_db)]


def _resolve_user(request: Request, db: Session) -> User | None:
    auth = request.headers.get("authorization", "")
    via_cookie = False
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
    else:
        token = request.cookies.get(ACCESS_COOKIE, "")
        via_cookie = bool(token)
    if not token:
        return None

    payload = decode_access_token(token)
    if payload is None:
        raise AppError("not_authenticated", 401)

    if via_cookie and request.method not in SAFE_METHODS:
        cookie_csrf = request.cookies.get(CSRF_COOKIE, "")
        header_csrf = request.headers.get(CSRF_HEADER, "")
        if not cookie_csrf or not header_csrf or not constant_time_equals(cookie_csrf, header_csrf):
            raise AppError("csrf_failed", 403)

    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active or user.anonymized_at is not None:
        raise AppError("not_authenticated", 401)
    return user


def get_optional_user(request: Request, db: DB) -> User | None:
    try:
        return _resolve_user(request, db)
    except AppError as exc:
        # An expired token on a public endpoint should not break anonymous access.
        if exc.code == "not_authenticated":
            return None
        raise


def get_current_user(request: Request, db: DB) -> User:
    user = _resolve_user(request, db)
    if user is None:
        raise AppError("not_authenticated", 401)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def require_roles(*roles: Role) -> Callable[[User], User]:
    def dependency(user: CurrentUser) -> User:
        if not user.has_role(*roles):
            raise AppError("forbidden", 403)
        return user

    return dependency


def require_verified(user: CurrentUser) -> User:
    if not user.email_verified:
        raise AppError("email_not_verified", 403)
    return user


StudentUser = Annotated[User, Depends(require_roles(Role.STUDENT))]
MentorUser = Annotated[User, Depends(require_roles(Role.MENTOR, Role.ADMIN))]
AdminUser = Annotated[User, Depends(require_roles(Role.ADMIN))]
VerifiedUser = Annotated[User, Depends(require_verified)]


def get_locale(request: Request) -> Locale:
    return pick_locale(request.headers.get("accept-language"))


RequestLocale = Annotated[Locale, Depends(get_locale)]
