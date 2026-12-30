import json
import logging
import smtplib
import urllib.error
import urllib.request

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
    verification_link = f"{settings.FRONTEND_URL.rstrip('/')}/?{query}"

    subject = "Verify your DesignReify account"
    body = f"""Hello {full_name},

Thank you for registering with DesignReify.

Please verify your email address by opening the link below:

{verification_link}

This verification link expires in 24 hours and can only be used once.

If you did not request this registration, you can ignore this email.

Regards,
DesignReify Team
"""

    if settings.APP_ENV == "development":
        logger.info("Development verification email generated for %s", recipient_email)
        print("\n" + "=" * 65)
        print("DESIGNREIFY EMAIL VERIFICATION")
        print("=" * 65)
        print(f"Recipient: {recipient_email}")
        print(f"Verification link:\n{verification_link}")
        print("=" * 65 + "\n")
        return

    # Google Apps Script Gmail relay takes priority when configured.
    if settings.GOOGLE_APPS_SCRIPT_URL and settings.GOOGLE_APPS_SCRIPT_SECRET:
        payload = json.dumps({
            "secret": settings.GOOGLE_APPS_SCRIPT_SECRET,
            "to": recipient_email,
            "name": full_name,
            "subject": subject,
            "text": body,
        }).encode("utf-8")

        request = urllib.request.Request(
            settings.GOOGLE_APPS_SCRIPT_URL,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "User-Agent": "DesignReify/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                response_text = response.read().decode("utf-8", errors="replace")
                status_code = response.status

            try:
                result = json.loads(response_text)
            except json.JSONDecodeError as exc:
                logger.error(
                    "Google Apps Script returned non-JSON response for %s "
                    "(HTTP %s): %s",
                    recipient_email,
                    status_code,
                    response_text[:1500],
                )
                raise RuntimeError(
                    "Google Apps Script returned an invalid response."
                ) from exc

            if result.get("success") is not True:
                # Never log the request payload or secret.
                relay_error = str(result.get("error", "Unknown relay error"))[:500]
                logger.error(
                    "Google Apps Script rejected verification email for %s: %s",
                    recipient_email,
                    relay_error,
                )
                raise RuntimeError(
                    f"Google Apps Script rejected the email: {relay_error}"
                )

            logger.info(
                "Google Apps Script accepted verification email for %s",
                recipient_email,
            )
            return

        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8", errors="replace")
            logger.error(
                "Google Apps Script HTTP error for %s (HTTP %s): %s",
                recipient_email,
                exc.code,
                error_body[:1500],
            )
            raise RuntimeError(
                f"Google Apps Script returned HTTP {exc.code}."
            ) from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            logger.exception(
                "Google Apps Script connection failed for %s",
                recipient_email,
            )
            raise RuntimeError(
                "Could not connect to Google Apps Script email relay."
            ) from exc

    # Resend fallback when the Google Apps Script relay is not configured.
    if settings.RESEND_API_KEY:
        payload = json.dumps({
            "from": settings.RESEND_FROM_EMAIL,
            "to": [recipient_email],
            "subject": subject,
            "text": body,
        }).encode("utf-8")

        request = urllib.request.Request(
            "https://api.resend.com/emails",
            data=payload,
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                "Content-Type": "application/json",
                "User-Agent": "DesignReify/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                result = json.loads(response.read().decode("utf-8"))
            logger.info(
                "Verification email accepted by Resend for %s (id=%s)",
                recipient_email,
                result.get("id", "unknown"),
            )
            return
        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8", errors="replace")
            logger.error(
                "Resend rejected verification email for %s (HTTP %s): %s",
                recipient_email,
                exc.code,
                error_body[:1000],
            )
            raise RuntimeError(
                f"Resend email delivery failed with HTTP {exc.code}."
            ) from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            logger.exception(
                "Could not reach Resend API while sending to %s",
                recipient_email,
            )
            raise RuntimeError(
                "Could not connect to the Resend email API."
            ) from exc

    smtp_values = (
        settings.SMTP_HOST,
        settings.SMTP_USERNAME,
        settings.SMTP_PASSWORD,
        settings.SMTP_FROM_EMAIL,
    )
    if not all(smtp_values):
        raise RuntimeError(
            "Email delivery is not configured. Set Google Apps Script, RESEND_API_KEY, "
            "or complete SMTP configuration."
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
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(message)
    except (smtplib.SMTPException, OSError):
        logger.exception("Failed to send verification email to %s", recipient_email)
        raise
