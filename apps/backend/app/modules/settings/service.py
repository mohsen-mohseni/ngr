from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.settings.models import SiteSetting

DEFAULTS: dict[str, Any] = {
    "brand_name_fa": "اپلای با من",
    "brand_name_en": "ApplyWithMe",
    "contact_email": None,
    "contact_phone": None,
    "telegram_url": None,
    "whatsapp_url": None,
    "instagram_url": None,
    "linkedin_url": None,
    "address_fa": None,
    "address_en": None,
    "default_mentor_id": None,
    "payment_instructions_irr_fa": None,
    "payment_instructions_irr_en": None,
    "payment_instructions_eur_fa": None,
    "payment_instructions_eur_en": None,
    "order_expiry_hours": 48,
    "auto_confirm_days": 7,
    "terms_version": "1.0",
}

PUBLIC_KEYS = [
    "brand_name_fa",
    "brand_name_en",
    "contact_email",
    "contact_phone",
    "telegram_url",
    "whatsapp_url",
    "instagram_url",
    "linkedin_url",
    "address_fa",
    "address_en",
]


def get_all(db: Session) -> dict[str, Any]:
    stored = {s.key: s.value for s in db.scalars(select(SiteSetting))}
    return {key: stored.get(key, default) for key, default in DEFAULTS.items()}


def get_value(db: Session, key: str) -> Any:
    setting = db.get(SiteSetting, key)
    return setting.value if setting is not None else DEFAULTS.get(key)


def update(db: Session, values: dict[str, Any]) -> dict[str, Any]:
    for key, value in values.items():
        if key not in DEFAULTS:
            continue
        setting = db.get(SiteSetting, key)
        if setting is None:
            db.add(SiteSetting(key=key, value=value))
        else:
            setting.value = value
    db.flush()
    return get_all(db)
