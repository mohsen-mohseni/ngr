"""Test setup: an isolated SQLite database and upload directory per test session.

Set TEST_DATABASE_URL to run the suite against MySQL instead (recommended in CI to cover FULLTEXT search).
"""

import os
import tempfile
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

_tmp = Path(tempfile.mkdtemp(prefix="awm-tests-"))
os.environ["APP_ENV"] = "test"
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-0123456789"
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", f"sqlite:///{_tmp / 'test.db'}")
os.environ["UPLOAD_DIR"] = str(_tmp / "uploads")
os.environ["MEDIA_DIR"] = str(_tmp / "media")
os.environ["SMTP_HOST"] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

import app.models  # noqa: E402, F401
from app.core.db import Base, SessionLocal, engine, utcnow  # noqa: E402
from app.core.enums import Role  # noqa: E402
from app.core.security import create_access_token, hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.auth.models import User  # noqa: E402

PASSWORD = "Str0ng-pass!"


@pytest.fixture(scope="session", autouse=True)
def _schema() -> Iterator[None]:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean_tables() -> Iterator[None]:
    yield
    with engine.begin() as conn:
        if engine.dialect.name == "mysql":
            conn.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())
        if engine.dialect.name == "mysql":
            conn.execute(text("SET FOREIGN_KEY_CHECKS=1"))


@pytest.fixture
def db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def make_user(db: Session) -> Callable[..., User]:
    counter = {"n": 0}

    def _make(*roles: Role, verified: bool = True, email: str | None = None, locale: str = "en") -> User:
        counter["n"] += 1
        user = User(
            email=email or f"user{counter['n']}@example.com",
            full_name=f"User {counter['n']}",
            password_hash=hash_password(PASSWORD),
            locale=locale,
            email_verified_at=utcnow() if verified else None,
        )
        user.set_roles(list(roles) or [Role.STUDENT])
        db.add(user)
        db.commit()
        return user

    return _make


def auth(user: User) -> dict[str, str]:
    """Bearer auth (no CSRF needed) for API tests."""
    return {"Authorization": f"Bearer {create_access_token(user.id, user.roles)}"}


def ok(response: Any, status: int = 200) -> Any:
    assert response.status_code == status, response.text
    return response.json() if response.content else None
