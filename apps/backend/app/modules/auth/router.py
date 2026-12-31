from fastapi import APIRouter, BackgroundTasks, Request, Response

from app.core.deps import DB, REFRESH_COOKIE, CurrentUser
from app.core.errors import AppError
from app.core.ratelimit import enforce
from app.modules.auth import service
from app.modules.auth.schemas import (
    AuthOut,
    ChangePasswordIn,
    DeletionRequestIn,
    EmailIn,
    LoginIn,
    RefreshIn,
    RegisterIn,
    ResetPasswordIn,
    TokenIn,
    UpdateMeIn,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=201)
def register(data: RegisterIn, request: Request, db: DB, background: BackgroundTasks) -> UserOut:
    enforce(request, "register", limit=10, window_seconds=3600)
    return UserOut.model_validate(service.register(db, data, background))


@router.post("/login", response_model=AuthOut)
def login(data: LoginIn, request: Request, response: Response, db: DB) -> AuthOut:
    enforce(request, "login", limit=10, window_seconds=900, extra_key=data.email)
    user = service.authenticate(db, data.email, data.password)
    access = service.start_session(db, user, request, response)
    return AuthOut(user=UserOut.model_validate(user), access_token=access)


@router.post("/refresh", response_model=AuthOut)
def refresh(request: Request, response: Response, db: DB, data: RefreshIn | None = None) -> AuthOut:
    raw = (data.refresh_token if data else None) or request.cookies.get(REFRESH_COOKIE)
    if not raw:
        raise AppError("not_authenticated", 401)
    user, access = service.rotate_session(db, raw, request, response)
    return AuthOut(user=UserOut.model_validate(user), access_token=access)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: DB) -> Response:
    service.end_session(db, request.cookies.get(REFRESH_COOKIE))
    response.status_code = 204
    service.clear_cookies(response)
    return response


@router.post("/verify-email", response_model=UserOut)
def verify_email(data: TokenIn, db: DB) -> UserOut:
    return UserOut.model_validate(service.verify_email(db, data.token))


@router.post("/resend-verification", status_code=204)
def resend_verification(request: Request, user: CurrentUser, db: DB, background: BackgroundTasks) -> None:
    enforce(request, "resend_verification", limit=5, window_seconds=3600, extra_key=user.email)
    service.resend_verification(db, user, background)


@router.post("/forgot-password", status_code=204)
def forgot_password(data: EmailIn, request: Request, db: DB, background: BackgroundTasks) -> None:
    enforce(request, "forgot_password", limit=5, window_seconds=3600, extra_key=data.email)
    service.forgot_password(db, data.email, background)


@router.post("/reset-password", status_code=204)
def reset_password(data: ResetPasswordIn, db: DB) -> None:
    service.reset_password(db, data.token, data.password)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
def update_me(data: UpdateMeIn, user: CurrentUser, db: DB) -> UserOut:
    for field, value in data.model_dump(exclude_unset=True).items():
        if field in ("full_name", "locale") and value is None:
            continue
        setattr(user, field, value)
    db.commit()
    return UserOut.model_validate(user)


@router.post("/change-password", status_code=204)
def change_password(data: ChangePasswordIn, user: CurrentUser, db: DB) -> None:
    service.change_password(db, user, data.current_password, data.new_password)


@router.post("/request-deletion", status_code=204)
def request_deletion(data: DeletionRequestIn, user: CurrentUser, db: DB, background: BackgroundTasks) -> None:
    service.request_deletion(db, user, data.reason, background)
