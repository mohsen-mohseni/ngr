import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.i18n import pick_locale, translate

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Domain error rendered as the standard error envelope."""

    def __init__(self, code: str, status_code: int = 400, details: list[dict[str, Any]] | None = None):
        super().__init__(code)
        self.code = code
        self.status_code = status_code
        self.details = details or []


def not_found() -> AppError:
    return AppError("not_found", 404)


def forbidden() -> AppError:
    return AppError("forbidden", 403)


def conflict(code: str = "conflict") -> AppError:
    return AppError(code, 409)


def field_error(field: str, code: str, status_code: int = 422) -> AppError:
    return AppError(code, status_code, [{"field": field, "code": code, "message": code}])


_HTTP_CODES = {401: "not_authenticated", 403: "forbidden", 404: "not_found", 405: "not_found", 429: "rate_limited"}


def _envelope(request: Request, code: str, status_code: int, details: list[dict[str, Any]]) -> JSONResponse:
    locale = pick_locale(request.headers.get("accept-language"))
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": translate(code, locale), "details": details}},
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        return _envelope(request, exc.code, exc.status_code, exc.details)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        details = []
        for err in exc.errors():
            loc = [str(p) for p in err.get("loc", ()) if p not in ("body", "query", "path")]
            details.append({"field": ".".join(loc), "code": err.get("type", "invalid"), "message": err.get("msg", "")})
        return _envelope(request, "validation_error", 422, details)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = _HTTP_CODES.get(exc.status_code, "internal_error" if exc.status_code >= 500 else "conflict")
        return _envelope(request, code, exc.status_code, [])

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return _envelope(request, "internal_error", 500, [])
