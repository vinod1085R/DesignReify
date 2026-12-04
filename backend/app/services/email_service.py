import logging
import smtplib

from email.message import EmailMessage
from urllib.parse import urlencode

from app.core.config import settings


logger = logging.getLogger(__name__)


def send_verification_email(
    recipient_email: str,
    full_name: str,
    verification_token: str,
) -> None:

    query = urlencode({"token": verification_token})

    verification_link = (
        f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?{query}"
    )

    subject = "Verify your DesignReify account"

    body = f"""
Hello {full_name},

Thank you for registering with DesignReify.

Please verify your email address by opening the link below:

{verification_link}

This verification link expires in 24 hours and can only be used once.

If you did not request this registration, you can ignore this email.

Regards,
DesignReify Team
"""

    # Development mode: display the link in the backend terminal.
    if settings.APP_ENV == "development":

        logger.info(
            "Development verification email generated for %s",
            recipient_email,
        )

        print("\n" + "=" * 65)
        print("DESIGNREIFY EMAIL VERIFICATION")
        print("=" * 65)
        print(f"Recipient: {recipient_email}")
        print(f"Verification link:\n{verification_link}")
        print("=" * 65 + "\n")

        return

    # Production must have complete SMTP configuration.
    smtp_values = (
        settings.SMTP_HOST,
        settings.SMTP_USERNAME,
        settings.SMTP_PASSWORD,
        settings.SMTP_FROM_EMAIL,
    )

    if not all(smtp_values):
        raise RuntimeError(
            "SMTP configuration is incomplete. "
            "Cannot send verification email."
        )

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = recipient_email
    message.set_content(body)

    try:
        with smtplib.SMTP(
            settings.SMTP_HOST,
            settings.SMTP_PORT,
            timeout=settings.SMTP_TIMEOUT,
        ) as server:

            server.ehlo()

            if settings.SMTP_USE_TLS:
                server.starttls()
                server.ehlo()

            server.login(
                settings.SMTP_USERNAME,
                settings.SMTP_PASSWORD,
            )

            server.send_message(message)

    except (smtplib.SMTPException, OSError):
        logger.exception(
            "Failed to send verification email to %s",
            recipient_email,
        )
        raise
    