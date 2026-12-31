from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from starlette.requests import Request
from starlette.responses import Response

import app.models  # noqa: F401 - register all models before mappers configure
from app.core.config import get_settings
from app.core.db import SessionLocal
from app.core.errors import AppError, register_exception_handlers
from app.core.logging import RequestContextMiddleware, configure_logging
from app.modules.academic.admin_router import router as academic_admin_router
from app.modules.academic.router import router as academic_router
from app.modules.admin.router import router as admin_router
from app.modules.applications.router import router as applications_router
from app.modules.auth.router import router as auth_router
from app.modules.catalog.router import admin_router as catalog_admin_router
from app.modules.catalog.router import router as catalog_router
from app.modules.content.router import admin_router as content_admin_router
from app.modules.content.router import router as content_router
from app.modules.documents.router import router as documents_router
from app.modules.leads.router import admin_router as leads_admin_router
from app.modules.leads.router import router as leads_router
from app.modules.messaging.router import router as messaging_router
from app.modules.notifications.router import router as notifications_router
from app.modules.orders.admin_router import router as orders_admin_router
from app.modules.orders.mentor_router import router as mentor_router
from app.modules.orders.router import router as orders_router
from app.modules.payments.router import admin_router as payments_admin_router
from app.modules.payments.router import router as payments_router
from app.modules.profiles.router import router as profiles_router
from app.modules.saved.router import router as saved_router
from app.modules.sessions.router import router as sessions_router
from app.modules.settings.router import admin_router as settings_admin_router
from app.modules.settings.router import router as settings_router

settings = get_settings()
configure_logging(settings.log_level, json_logs=settings.app_env in ("production", "staging"))

app = FastAPI(
    title=f"{settings.app_name} API",
    version="0.1.0",
    docs_url=None if settings.is_production else "/api/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/api/openapi.json",
)

if settings.cors_origin_list:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):  # type: ignore[no-untyped-def]
    response: Response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "DENY")
    # Personalised API responses must never be cached by browsers or proxies.
    authenticated = "authorization" in request.headers or "access_token" in request.cookies
    if request.url.path.startswith("/api/v1/") and authenticated:
        response.headers.setdefault("Cache-Control", "private, no-store")
    return response


app.add_middleware(RequestContextMiddleware)
register_exception_handlers(app)

if not settings.is_production:
    # In production nginx serves /media straight from the volume.
    from fastapi.staticfiles import StaticFiles

    settings.media_dir.mkdir(parents=True, exist_ok=True)
    app.mount(settings.media_url_prefix, StaticFiles(directory=settings.media_dir), name="media")

api = APIRouter(prefix="/api/v1")


@api.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@api.get("/health/ready", tags=["health"])
def ready() -> dict[str, str]:
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception as exc:
        raise AppError("internal_error", 503) from exc
    return {"status": "ok", "database": "ok"}


for router in (
    auth_router,
    profiles_router,
    saved_router,
    applications_router,
    academic_router,
    catalog_router,
    orders_router,
    payments_router,
    messaging_router,
    documents_router,
    sessions_router,
    notifications_router,
    content_router,
    leads_router,
    settings_router,
    mentor_router,
    admin_router,
    academic_admin_router,
    catalog_admin_router,
    orders_admin_router,
    payments_admin_router,
    content_admin_router,
    leads_admin_router,
    settings_admin_router,
):
    api.include_router(router)

app.include_router(api)
