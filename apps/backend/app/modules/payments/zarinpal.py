"""Minimal Zarinpal v4 client (request → StartPay redirect → verify)."""

import logging
from dataclasses import dataclass

import httpx

from app.core.config import get_settings
from app.core.errors import AppError

logger = logging.getLogger(__name__)

TIMEOUT = httpx.Timeout(15.0)


@dataclass
class VerifyResult:
    ok: bool
    ref_id: str | None = None
    card_pan: str | None = None
    code: int | None = None


def _base() -> str:
    return "https://sandbox.zarinpal.com" if get_settings().zarinpal_sandbox else "https://payment.zarinpal.com"


def _merchant_id() -> str:
    merchant = get_settings().zarinpal_merchant_id
    if not merchant:
        raise AppError("payment_gateway_unavailable", 503)
    return merchant


def request_payment(amount_irr: int, description: str, callback_url: str, email: str | None, mobile: str | None) -> str:
    """Returns the payment authority; raises AppError on any failure."""
    payload: dict[str, object] = {
        "merchant_id": _merchant_id(),
        "amount": amount_irr,
        "currency": "IRR",
        "description": description[:255],
        "callback_url": callback_url,
        "metadata": {k: v for k, v in {"email": email, "mobile": mobile}.items() if v},
    }
    try:
        response = httpx.post(f"{_base()}/pg/v4/payment/request.json", json=payload, timeout=TIMEOUT)
        body = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Zarinpal request failed: %s", exc)
        raise AppError("payment_gateway_unavailable", 503) from exc
    data = body.get("data") or {}
    if data.get("code") != 100 or not data.get("authority"):
        logger.warning("Zarinpal request rejected: %s", body.get("errors"))
        raise AppError("payment_gateway_unavailable", 503)
    return str(data["authority"])


def start_pay_url(authority: str) -> str:
    return f"{_base()}/pg/StartPay/{authority}"


def verify_payment(amount_irr: int, authority: str) -> VerifyResult:
    payload = {"merchant_id": _merchant_id(), "amount": amount_irr, "authority": authority}
    try:
        response = httpx.post(f"{_base()}/pg/v4/payment/verify.json", json=payload, timeout=TIMEOUT)
        body = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Zarinpal verify failed: %s", exc)
        return VerifyResult(ok=False)
    data = body.get("data") or {}
    code = data.get("code")
    # 100 = verified now, 101 = already verified earlier (idempotent success).
    if code in (100, 101):
        return VerifyResult(ok=True, ref_id=str(data.get("ref_id")), card_pan=data.get("card_pan"), code=code)
    logger.info("Zarinpal verify not successful: code=%s errors=%s", code, body.get("errors"))
    return VerifyResult(ok=False, code=code)
