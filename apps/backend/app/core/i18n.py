"""Server-side translations for error messages. Clients should rely on the stable `code`."""

from app.core.enums import Locale

ERROR_MESSAGES: dict[str, dict[str, str]] = {
    "not_authenticated": {"en": "Please log in to continue.", "fa": "برای ادامه وارد حساب کاربری شوید."},
    "forbidden": {"en": "You do not have permission to do this.", "fa": "اجازهٔ انجام این کار را ندارید."},
    "not_found": {"en": "The requested item was not found.", "fa": "مورد درخواستی پیدا نشد."},
    "conflict": {"en": "This action conflicts with the current state.", "fa": "این عملیات با وضعیت فعلی سازگار نیست."},
    "validation_error": {"en": "Some fields are invalid.", "fa": "برخی از فیلدها معتبر نیستند."},
    "rate_limited": {
        "en": "Too many attempts. Please try again later.",
        "fa": "تلاش‌های زیادی انجام شده است. کمی بعد دوباره امتحان کنید.",
    },
    "csrf_failed": {
        "en": "Security check failed. Refresh the page and try again.",
        "fa": "بررسی امنیتی ناموفق بود. صفحه را تازه کنید و دوباره تلاش کنید.",
    },
    "email_taken": {"en": "An account with this email already exists.", "fa": "حسابی با این ایمیل از قبل وجود دارد."},
    "invalid_credentials": {"en": "Email or password is incorrect.", "fa": "ایمیل یا رمز عبور نادرست است."},
    "account_disabled": {"en": "This account is disabled.", "fa": "این حساب غیرفعال شده است."},
    "email_not_verified": {"en": "Please verify your email address first.", "fa": "ابتدا ایمیل خود را تأیید کنید."},
    "invalid_token": {"en": "This link is invalid or has expired.", "fa": "این لینک نامعتبر است یا منقضی شده است."},
    "wrong_password": {"en": "Current password is incorrect.", "fa": "رمز عبور فعلی نادرست است."},
    "profile_incomplete": {
        "en": "Please complete your profile before purchasing.",
        "fa": "پیش از خرید، پروفایل خود را کامل کنید.",
    },
    "service_unavailable": {
        "en": "This service is not available for direct purchase.",
        "fa": "این خدمت برای خرید مستقیم در دسترس نیست.",
    },
    "price_unavailable": {
        "en": "This service has no price in the selected currency.",
        "fa": "این خدمت در ارز انتخاب‌شده قیمت ندارد.",
    },
    "coupon_invalid": {"en": "This discount code is not valid.", "fa": "این کد تخفیف معتبر نیست."},
    "order_not_payable": {
        "en": "This order cannot be paid in its current state.",
        "fa": "این سفارش در وضعیت فعلی قابل پرداخت نیست.",
    },
    "payment_failed": {"en": "Payment could not be completed.", "fa": "پرداخت انجام نشد."},
    "payment_gateway_unavailable": {
        "en": "The payment gateway is not available right now.",
        "fa": "درگاه پرداخت در حال حاضر در دسترس نیست.",
    },
    "revision_limit_reached": {
        "en": "All included revisions have been used.",
        "fa": "همهٔ دفعات بازبینی این خدمت استفاده شده است.",
    },
    "invalid_state": {
        "en": "This action is not allowed in the current state.",
        "fa": "این کار در وضعیت فعلی مجاز نیست.",
    },
    "file_too_large": {"en": "The file is too large.", "fa": "حجم فایل بیش از حد مجاز است."},
    "file_type_not_allowed": {"en": "This file type is not allowed.", "fa": "این نوع فایل مجاز نیست."},
    "slug_taken": {"en": "This slug is already in use.", "fa": "این نامک قبلاً استفاده شده است."},
    "in_use": {"en": "This item is in use and cannot be deleted.", "fa": "این مورد در حال استفاده است و حذف نمی‌شود."},
    "internal_error": {"en": "Something went wrong. Please try again.", "fa": "خطایی رخ داد. لطفاً دوباره تلاش کنید."},
}


def pick_locale(accept_language: str | None) -> Locale:
    if not accept_language:
        return Locale.FA
    primary = accept_language.split(",")[0].strip().lower()
    return Locale.EN if primary.startswith("en") else Locale.FA


def translate(code: str, locale: Locale) -> str:
    messages = ERROR_MESSAGES.get(code) or ERROR_MESSAGES["internal_error"]
    return messages[locale.value]
