import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import make_msgid

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def send_email(to: str, subject: str, text: str, html: str | None = None) -> None:
    """Send an email synchronously. Call through BackgroundTasks from request handlers.

    Without SMTP configuration (local development) the message is logged instead of sent.
    Failures are logged and swallowed: notifications must never break the business transaction.
    """
    settings = get_settings()
    if not settings.smtp_host:
        logger.info("Email (SMTP not configured) to=%s subject=%s\n%s", to, subject, text)
        return

    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg["Message-ID"] = make_msgid()
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")

    try:
        if settings.smtp_ssl:
            with smtplib.SMTP_SSL(
                settings.smtp_host, settings.smtp_port, context=ssl.create_default_context(), timeout=20
            ) as smtp:
                _login_and_send(smtp, msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
                if settings.smtp_tls:
                    smtp.starttls(context=ssl.create_default_context())
                _login_and_send(smtp, msg)
    except (smtplib.SMTPException, OSError):
        logger.exception("Failed to send email to %s", to)


def _login_and_send(smtp: smtplib.SMTP, msg: EmailMessage) -> None:
    settings = get_settings()
    if settings.smtp_user and settings.smtp_password:
        smtp.login(settings.smtp_user, settings.smtp_password)
    smtp.send_message(msg)
