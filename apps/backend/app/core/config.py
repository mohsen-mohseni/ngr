from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration, loaded from environment variables (and `.env` in development)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: Literal["development", "test", "staging", "production"] = "development"
    app_name: str = "ApplyWithMe"
    log_level: str = "INFO"

    secret_key: str = "change-me"  # noqa: S105 - rejected outside development
    database_url: str = "mysql+pymysql://app:app@mysql:3306/app?charset=utf8mb4"
    sql_echo: bool = False

    # Comma-separated list of allowed origins; empty in production when served same-origin behind nginx.
    cors_origins: str = ""
    frontend_url: str = "http://localhost:3000"
    backend_public_url: str = "http://localhost:8000"

    access_token_minutes: int = 15
    refresh_token_days: int = 30
    verification_token_hours: int = 48
    password_reset_token_minutes: int = 60
    cookie_secure: bool = False
    cookie_domain: str | None = None

    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "ApplyWithMe <no-reply@example.com>"
    smtp_tls: bool = True
    smtp_ssl: bool = False

    zarinpal_merchant_id: str | None = None
    zarinpal_sandbox: bool = True

    upload_dir: Path = Path("/data/uploads")
    media_dir: Path = Path("/data/media")
    media_url_prefix: str = "/media"
    max_upload_mb: int = 10

    first_admin_email: str | None = None
    first_admin_password: str | None = None

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @model_validator(mode="after")
    def _check_production_secrets(self) -> "Settings":
        if self.app_env in ("production", "staging"):
            if self.secret_key == "change-me" or len(self.secret_key) < 32:  # noqa: S105
                raise ValueError("SECRET_KEY must be set to a random value of at least 32 characters")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true outside development")
            if self.first_admin_password and (
                len(self.first_admin_password) < 12
                or self.first_admin_password.lower() in {"changeme123!", "admin123456"}
            ):
                raise ValueError("FIRST_ADMIN_PASSWORD must be a strong password (12+ characters)")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
