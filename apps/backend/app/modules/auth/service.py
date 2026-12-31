from datetime import timedelta

from fastapi import BackgroundTasks, Request, Response
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import utcnow
from app.core.deps import ACCESS_COOKIE, CSRF_COOKIE, REFRESH_COOKIE
from app.core.enums import DeletionRequestStatus, Role, TokenPurpose
from app.core.errors import AppError
from app.core.ratelimit import client_ip
from app.core.security import (
    create_access_token,
    generate_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.modules.auth.models import DeletionRequest, OneTimeToken, RefreshToken, User
from app.modules.auth.schemas import RegisterIn
from app.modules.notifications import service as notifications
from app.modules.settings import service as site_settings

REFRESH_COOKIE_PATH = "/api/v1/auth"


def normalize_email(email: str) -> str:
    return email.strip().lower()


def get_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == normalize_email(email)))


def register(db: Session, data: RegisterIn, background: BackgroundTasks) -> User:
    if get_by_email(db, data.email) is not None:
        raise AppError("email_taken", 409, [{"field": "email", "code": "email_taken", "message": "email_taken"}])
    user = User(
        email=normalize_email(data.email),
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        phone=data.phone,
        locale=data.locale,
        terms_accepted_at=utcnow(),
        terms_version=str(site_settings.get_value(db, "terms_version")),
    )
    user.set_roles([Role.STUDENT])
    db.add(user)
    db.flush()
    token = create_one_time_token(db, user, TokenPurpose.VERIFY_EMAIL)
    db.commit()
    notifications.send_verification_email(user, token, background)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = get_by_email(db, email)
    if user is None or user.anonymized_at is not None or not verify_password(password, user.password_hash):
        raise AppError("invalid_credentials", 401)
    if not user.is_active:
        raise AppError("account_disabled", 403)
    return user


# --- one-time tokens -------------------------------------------------------------------------


def create_one_time_token(db: Session, user: User, purpose: TokenPurpose) -> str:
    settings = get_settings()
    lifetime = (
        timedelta(hours=settings.verification_token_hours)
        if purpose == TokenPurpose.VERIFY_EMAIL
        else timedelta(minutes=settings.password_reset_token_minutes)
    )
    # Invalidate earlier unused tokens for the same purpose.
    db.execute(
        update(OneTimeToken)
        .where(OneTimeToken.user_id == user.id, OneTimeToken.purpose == purpose, OneTimeToken.used_at.is_(None))
        .values(used_at=utcnow())
    )
    raw = generate_token()
    db.add(OneTimeToken(user_id=user.id, purpose=purpose, token_hash=hash_token(raw), expires_at=utcnow() + lifetime))
    return raw


def consume_one_time_token(db: Session, raw: str, purpose: TokenPurpose) -> User:
    token = db.scalar(select(OneTimeToken).where(OneTimeToken.token_hash == hash_token(raw)))
    if token is None or token.purpose != purpose or token.used_at is not None or token.expires_at < utcnow():
        raise AppError("invalid_token", 400)
    token.used_at = utcnow()
    user = db.get(User, token.user_id)
    if user is None or user.anonymized_at is not None:
        raise AppError("invalid_token", 400)
    return user


def verify_email(db: Session, raw: str) -> User:
    user = consume_one_time_token(db, raw, TokenPurpose.VERIFY_EMAIL)
    if user.email_verified_at is None:
        user.email_verified_at = utcnow()
    db.commit()
    return user


def resend_verification(db: Session, user: User, background: BackgroundTasks) -> None:
    if user.email_verified:
        return
    token = create_one_time_token(db, user, TokenPurpose.VERIFY_EMAIL)
    db.commit()
    notifications.send_verification_email(user, token, background)


def forgot_password(db: Session, email: str, background: BackgroundTasks) -> None:
    user = get_by_email(db, email)
    if user is None or not user.is_active or user.anonymized_at is not None:
        return  # do not reveal whether the account exists
    token = create_one_time_token(db, user, TokenPurpose.RESET_PASSWORD)
    db.commit()
    notifications.send_password_reset_email(user, token, background)


def reset_password(db: Session, raw: str, new_password: str) -> None:
    user = consume_one_time_token(db, raw, TokenPurpose.RESET_PASSWORD)
    user.password_hash = hash_password(new_password)
    # A successful reset proves control of the mailbox.
    if user.email_verified_at is None:
        user.email_verified_at = utcnow()
    revoke_all_refresh_tokens(db, user.id)
    db.commit()


def change_password(db: Session, user: User, current: str, new: str) -> None:
    if not verify_password(current, user.password_hash):
        raise AppError("wrong_password", 400, [{"field": "current_password", "code": "wrong_password", "message": ""}])
    user.password_hash = hash_password(new)
    revoke_all_refresh_tokens(db, user.id)
    db.commit()


# --- sessions (refresh tokens + cookies) -----------------------------------------------------


def revoke_all_refresh_tokens(db: Session, user_id: int) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )


def _set_cookies(response: Response, access: str, refresh: str, csrf: str) -> None:
    settings = get_settings()
    common = {"secure": settings.cookie_secure, "samesite": "lax", "domain": settings.cookie_domain}
    response.set_cookie(
        ACCESS_COOKIE, access, max_age=settings.access_token_minutes * 60, httponly=True, path="/", **common
    )
    response.set_cookie(
        REFRESH_COOKIE,
        refresh,
        max_age=settings.refresh_token_days * 86400,
        httponly=True,
        path=REFRESH_COOKIE_PATH,
        **common,
    )
    response.set_cookie(
        CSRF_COOKIE, csrf, max_age=settings.refresh_token_days * 86400, httponly=False, path="/", **common
    )


def clear_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(ACCESS_COOKIE, path="/", domain=settings.cookie_domain)
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH, domain=settings.cookie_domain)
    response.delete_cookie(CSRF_COOKIE, path="/", domain=settings.cookie_domain)


def start_session(db: Session, user: User, request: Request, response: Response) -> str:
    settings = get_settings()
    raw_refresh = generate_token(48)
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=utcnow() + timedelta(days=settings.refresh_token_days),
            user_agent=(request.headers.get("user-agent") or "")[:255],
            ip=client_ip(request),
        )
    )
    user.last_login_at = utcnow()
    db.commit()
    access = create_access_token(user.id, user.roles)
    _set_cookies(response, access, raw_refresh, generate_token(24))
    return access


def rotate_session(db: Session, raw_refresh: str, request: Request, response: Response) -> tuple[User, str]:
    token = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_refresh)))
    if token is None:
        raise AppError("not_authenticated", 401)
    if token.revoked_at is not None:
        # Reuse of a rotated token: assume theft and end every session of this user.
        revoke_all_refresh_tokens(db, token.user_id)
        db.commit()
        raise AppError("not_authenticated", 401)
    if token.expires_at < utcnow():
        raise AppError("not_authenticated", 401)
    user = db.get(User, token.user_id)
    if user is None or not user.is_active or user.anonymized_at is not None:
        raise AppError("not_authenticated", 401)
    token.revoked_at = utcnow()
    access = start_session(db, user, request, response)
    return user, access


def end_session(db: Session, raw_refresh: str | None) -> None:
    if raw_refresh:
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.token_hash == hash_token(raw_refresh), RefreshToken.revoked_at.is_(None))
            .values(revoked_at=utcnow())
        )
        db.commit()


# --- account deletion ------------------------------------------------------------------------


def request_deletion(db: Session, user: User, reason: str | None, background: BackgroundTasks) -> None:
    existing = db.scalar(
        select(DeletionRequest).where(
            DeletionRequest.user_id == user.id, DeletionRequest.status == DeletionRequestStatus.PENDING
        )
    )
    if existing is None:
        db.add(DeletionRequest(user_id=user.id, reason=reason))
        notifications.notify_admins(
            db,
            "admin_deletion_request",
            {"name": user.full_name},
            link="/admin/deletion-requests",
            background=background,
        )
    db.commit()


def anonymize_user(db: Session, user: User) -> None:
    """Removes personal data while keeping financial/order records intact for accounting."""
    from app.modules.applications.models import Application
    from app.modules.documents.models import Document
    from app.modules.documents.service import delete_document_file
    from app.modules.profiles.models import Education, StudentProfile, TestScore

    for document in db.scalars(select(Document).where(Document.owner_id == user.id)):
        delete_document_file(document)
        db.delete(document)
    for model in (Education, TestScore, Application):
        for row in db.scalars(select(model).where(model.user_id == user.id)):
            db.delete(row)
    profile = db.get(StudentProfile, user.id)
    if profile is not None:
        db.delete(profile)

    user.email = f"deleted-{user.id}@deleted.invalid"
    user.full_name = "Deleted user"
    user.phone = None
    user.password_hash = "!"  # noqa: S105 - unusable hash, login impossible
    user.is_active = False
    user.anonymized_at = utcnow()
    revoke_all_refresh_tokens(db, user.id)
    db.execute(
        update(DeletionRequest)
        .where(DeletionRequest.user_id == user.id, DeletionRequest.status == DeletionRequestStatus.PENDING)
        .values(status=DeletionRequestStatus.COMPLETED, completed_at=utcnow())
    )
