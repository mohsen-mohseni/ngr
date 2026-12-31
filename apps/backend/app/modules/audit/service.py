from typing import Any

from fastapi import Request
from sqlalchemy.orm import Session

from app.core.ratelimit import client_ip
from app.modules.audit.models import AuditLog
from app.modules.auth.models import User

_REDACT = {"password", "password_hash", "new_password", "current_password", "token"}


def _clean(data: dict[str, Any] | None) -> dict[str, Any] | None:
    if data is None:
        return None
    cleaned: dict[str, Any] = {}
    for key, value in data.items():
        if key in _REDACT:
            continue
        cleaned[key] = value if isinstance(value, str | int | float | bool | type(None) | list | dict) else str(value)
    return cleaned


def record(
    db: Session,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: int | str | None = None,
    data: dict[str, Any] | None = None,
    request: Request | None = None,
) -> None:
    """Adds an audit entry to the current transaction (committed with the business change)."""
    db.add(
        AuditLog(
            actor_id=actor.id if actor else None,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            data=_clean(data),
            ip=client_ip(request) if request else None,
        )
    )
