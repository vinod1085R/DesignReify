import hashlib
import logging
import secrets

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.core.config import settings
from app.core.security import hash_password, verify_password

from app.models import User, UserRole, AuditLog
from app.models.registration import (
    PlatformSettings,
    EmailVerificationToken,
    RegistrationRequest,
)

from app.schemas.registration import (
    InitialSetupRequest,
    EmailVerificationRequest,
    ResendVerificationRequest,
    ChangeInitialEmailRequest,
    RegistrationApplicationRequest,
    RegistrationApplicationResponse,
    RegistrationReviewRequest,
    RegistrationRequestItem,
)

from app.services.email_service import send_verification_email
from app.services.ledger_service import ensure_proprietor_ledger


router = APIRouter(
    prefix="/api/registration",
    tags=["Registration"],
)

logger = logging.getLogger(__name__)

# Shared lock key. Future proprietor approvals must use this same key.
PROPRIETOR_LOCK_KEY = 741852963


# ============================================================
# INITIAL PROPRIETOR SETUP
# ============================================================

@router.post(
    "/initial-setup",
    status_code=status.HTTP_201_CREATED,
)
def initial_setup(
    data: InitialSetupRequest,
    db: Session = Depends(get_db),
):
    """
    Creates the first DesignReify proprietor account.

    This endpoint can only successfully initialize the platform once.
    """

    # 1. Verify backend-only setup token.
    if not settings.INITIAL_SETUP_TOKEN:
        raise HTTPException(
            status_code=503,
            detail="Initial setup is not configured.",
        )

    if not secrets.compare_digest(
        data.setup_token,
        settings.INITIAL_SETUP_TOKEN,
    ):
        raise HTTPException(
            status_code=403,
            detail="Invalid initial setup credentials.",
        )

    raw_token = None
    user = None

    try:
        # 2. Serialize setup and future proprietor approvals.
        db.execute(
            text("SELECT pg_advisory_xact_lock(:lock_key)"),
            {"lock_key": PROPRIETOR_LOCK_KEY},
        )

        # 3. Check platform settings.
        platform = db.execute(
            select(PlatformSettings)
            .where(PlatformSettings.id == 1)
            .with_for_update()
        ).scalar_one_or_none()

        if platform is None:
            platform = PlatformSettings(
                id=1,
                setup_completed=False,
                max_proprietors=5,
            )
            db.add(platform)
            db.flush()

        if platform.setup_completed:
            raise HTTPException(
                status_code=409,
                detail="Initial setup has already been completed.",
            )

        # 4. Ensure no user already exists.
        existing_users = db.scalar(
            select(func.count()).select_from(User)
        )

        if existing_users:
            raise HTTPException(
                status_code=409,
                detail="The platform already has registered users.",
            )

        # 5. Check email uniqueness.
        existing_email = db.scalar(
            select(User.id).where(
                func.lower(User.email) == data.email
            )
        )

        if existing_email:
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists.",
            )

        # 6. Create first proprietor.
        user = User(
            full_name=data.full_name,
            email=data.email,
            password_hash=hash_password(data.password),
            role=UserRole.SUPER_ADMIN,
            is_active=True,
            is_verified=False,
        )

        db.add(user)
        db.flush()
        ensure_proprietor_ledger(db, user)

        # 7. Generate secure verification token.
        raw_token = secrets.token_urlsafe(32)

        token_hash = hashlib.sha256(
            raw_token.encode("utf-8")
        ).hexdigest()

        verification = EmailVerificationToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=datetime.now(timezone.utc)
            + timedelta(hours=24),
        )

        db.add(verification)

        # 8. Mark initial setup completed.
        platform.setup_completed = True

        # 9. Record audit activity.
        audit = AuditLog(
            actor_user_id=user.id,
            target_user_id=user.id,
            action="INITIAL_PROPRIETOR_REGISTERED",
            entity_type="USER",
            entity_id=str(user.id),
            details={
                "role": "SUPER_ADMIN",
                "email_verified": False,
            },
        )

        db.add(audit)

        # 10. Commit all database changes together.
        db.commit()

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        logger.exception(
            "Initial DesignReify setup failed."
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to complete initial setup.",
        )

    # 11. Send verification email after successful database commit.
    try:
        send_verification_email(
            recipient_email=user.email,
            full_name=user.full_name,
            verification_token=raw_token,
        )

    except Exception:
        logger.exception(
            "Initial proprietor created, but verification email delivery failed."
        )

    return {
        "success": True,
        "message": (
            "Initial proprietor account created. "
            "Please verify your email before signing in."
        ),
        "email": user.email,
        "email_verification_required": True,
    }



# ============================================================
# RESEND INITIAL PROPRIETOR VERIFICATION EMAIL
# ============================================================

@router.post("/resend-verification")
def resend_verification_email(
    data: ResendVerificationRequest,
    db: Session = Depends(get_db),
):
    # Always return the same public response to avoid account enumeration.
    generic_response = {
        "success": True,
        "message": "If an unverified account exists for this email, a verification link will be sent.",
    }

    try:
        now = datetime.now(timezone.utc)

        user = db.execute(
            select(User)
            .where(func.lower(User.email) == data.email)
            .with_for_update()
        ).scalar_one_or_none()

        # Existing user account (initial proprietor or another unverified user).
        if user is not None:
            if user.is_verified or not user.is_active:
                return generic_response
            token_filter = EmailVerificationToken.user_id == user.id
            registration = None
        else:
            # Pending worker/proprietor application: resend its own verification.
            registration = db.execute(
                select(RegistrationRequest)
                .where(
                    func.lower(RegistrationRequest.email) == data.email,
                    RegistrationRequest.status == "PENDING",
                    RegistrationRequest.email_verified.is_(False),
                )
                .with_for_update()
            ).scalar_one_or_none()
            if registration is None:
                return generic_response
            token_filter = (
                EmailVerificationToken.registration_request_id == registration.id
            )

        latest_token = db.scalar(
            select(EmailVerificationToken)
            .where(token_filter)
            .order_by(EmailVerificationToken.created_at.desc())
            .limit(1)
        )

        # Enforce a 60-second resend cooldown per account.
        if latest_token is not None:
            created_at = latest_token.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            if now - created_at < timedelta(seconds=60):
                return generic_response

        # Invalidate any previous unused tokens before issuing a fresh one.
        db.query(EmailVerificationToken).filter(
            token_filter,
            EmailVerificationToken.consumed_at.is_(None),
        ).update(
            {EmailVerificationToken.consumed_at: now},
            synchronize_session=False,
        )

        raw_token = secrets.token_urlsafe(32)
        db.add(
            EmailVerificationToken(
                user_id=user.id if registration is None else None,
                registration_request_id=(
                    registration.id if registration is not None else None
                ),
                token_hash=hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
                expires_at=now + timedelta(hours=24),
            )
        )
        db.commit()

        try:
            send_verification_email(
                recipient_email=(user.email if registration is None else registration.email),
                full_name=(user.full_name if registration is None else registration.full_name),
                verification_token=raw_token,
            )
        except Exception:
            logger.exception("Resent verification email delivery failed.")

        return generic_response

    except Exception:
        db.rollback()
        logger.exception("Verification email resend request failed.")
        # Keep the response generic; do not disclose account existence.
        return generic_response


# ============================================================
# EMAIL VERIFICATION
# ============================================================

@router.post("/verify-email")
def verify_email(
    data: EmailVerificationRequest,
    db: Session = Depends(get_db),
):
    # Hash the received token.
    token_hash = hashlib.sha256(
        data.token.encode("utf-8")
    ).hexdigest()

    try:
        # Lock the token row to prevent simultaneous reuse.
        verification = db.execute(
            select(EmailVerificationToken)
            .where(EmailVerificationToken.token_hash == token_hash)
            .with_for_update()
        ).scalar_one_or_none()

        if verification is None:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired verification link.",
            )

        now = datetime.now(timezone.utc)

        if verification.consumed_at is not None:
            raise HTTPException(
                status_code=400,
                detail="This verification link has already been used.",
            )

        if verification.expires_at <= now:
            raise HTTPException(
                status_code=400,
                detail="This verification link has expired.",
            )

        # Initial proprietor verification.
        if verification.user_id is not None:

            user = db.execute(
                select(User)
                .where(User.id == verification.user_id)
                .with_for_update()
            ).scalar_one_or_none()

            if user is None:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid verification request.",
                )

            if user.is_verified:
                raise HTTPException(
                    status_code=400,
                    detail="This account is already verified.",
                )

            user.is_verified = True

            db.add(
                AuditLog(
                    actor_user_id=user.id,
                    target_user_id=user.id,
                    action="EMAIL_VERIFIED",
                    entity_type="USER",
                    entity_id=str(user.id),
                    details={"email": user.email},
                )
            )

        # Future worker/proprietor application verification.
        elif verification.registration_request_id is not None:

            registration = db.execute(
                select(RegistrationRequest)
                .where(
                    RegistrationRequest.id
                    == verification.registration_request_id
                )
                .with_for_update()
            ).scalar_one_or_none()

            if registration is None:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid verification request.",
                )

            if registration.status != "PENDING":
                raise HTTPException(
                    status_code=400,
                    detail="This registration request is no longer pending.",
                )

            if registration.email_verified:
                raise HTTPException(
                    status_code=400,
                    detail="This email is already verified.",
                )

            registration.email_verified = True

        verification.consumed_at = now

        db.commit()

        return {
            "success": True,
            "message": "Email verified successfully.",
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        logger.exception("Email verification failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to verify email. Please try again.",
        )


# ============================================================
# WORKER / PROPRIETOR REGISTRATION APPLICATION
# ============================================================

@router.post(
    "/apply",
    response_model=RegistrationApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
def apply_for_registration(
    data: RegistrationApplicationRequest,
    db: Session = Depends(get_db),
):
    try:
        email = str(data.email).lower()

        # Check whether an account already exists.
        existing_user = db.scalar(
            select(User.id).where(
                func.lower(User.email) == email
            )
        )

        if existing_user:
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists.",
            )

        # Check for an existing pending application.
        existing_request = db.scalar(
            select(RegistrationRequest.id).where(
                func.lower(RegistrationRequest.email) == email,
                RegistrationRequest.status == "PENDING",
            )
        )

        if existing_request:
            raise HTTPException(
                status_code=409,
                detail="A pending application already exists for this email.",
            )

        # Create registration application.
        registration = RegistrationRequest(
            full_name=data.full_name,
            email=email,
            password_hash=hash_password(data.password),
            requested_role=data.requested_role,
            reason=data.reason,
            status="PENDING",
            email_verified=False,
        )

        db.add(registration)
        db.flush()

        # Generate verification token.
        raw_token = secrets.token_urlsafe(32)

        verification = EmailVerificationToken(
            registration_request_id=registration.id,
            token_hash=hashlib.sha256(
                raw_token.encode("utf-8")
            ).hexdigest(),
            expires_at=datetime.now(timezone.utc)
            + timedelta(hours=24),
        )

        db.add(verification)

        db.commit()

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        logger.exception("Registration application failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to submit registration application.",
        )

    # Send verification email after successful commit.
    try:
        send_verification_email(
            recipient_email=registration.email,
            full_name=registration.full_name,
            verification_token=raw_token,
        )

    except Exception:
        logger.exception(
            "Application verification email delivery failed."
        )

    return RegistrationApplicationResponse(
        request_id=registration.id,
        status="PENDING",
        message="Application submitted. Please verify your email.",
    )


# ============================================================
# VIEW REGISTRATION APPLICATIONS
# ============================================================

@router.get(
    "/requests",
    response_model=list[RegistrationRequestItem],
)
def get_registration_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Only proprietors can view registration applications.",
        )

    requests = db.scalars(
        select(RegistrationRequest)
        .where(RegistrationRequest.status == "PENDING")
        .order_by(RegistrationRequest.created_at.asc())
    ).all()

    return requests


# ============================================================
# APPROVE / REJECT REGISTRATION APPLICATIONS
# ============================================================

@router.post("/requests/{request_id}/review")
def review_registration(
    request_id: str,
    data: RegistrationReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Only proprietors can review applications.",
        )

    try:
        # Serialize proprietor approvals to enforce the five-account limit.
        db.execute(
            text("SELECT pg_advisory_xact_lock(:lock_key)"),
            {"lock_key": PROPRIETOR_LOCK_KEY},
        )

        registration = db.execute(
            select(RegistrationRequest)
            .where(RegistrationRequest.id == request_id)
            .with_for_update()
        ).scalar_one_or_none()

        if registration is None:
            raise HTTPException(
                status_code=404,
                detail="Registration application not found.",
            )

        if registration.status != "PENDING":
            raise HTTPException(
                status_code=409,
                detail="This application has already been reviewed.",
            )

        if data.decision == "APPROVE":

            # Applicant must verify their email first.
            if not registration.email_verified:
                raise HTTPException(
                    status_code=400,
                    detail="The applicant must verify their email first.",
                )

            # Check email uniqueness again before creating the account.
            existing_user = db.scalar(
                select(User.id).where(
                    func.lower(User.email) == registration.email.lower()
                )
            )

            if existing_user:
                raise HTTPException(
                    status_code=409,
                    detail="An account with this email already exists.",
                )

            # Determine assigned role.
            if registration.requested_role == "PROPRIETOR":

                platform = db.execute(
                    select(PlatformSettings)
                    .where(PlatformSettings.id == 1)
                    .with_for_update()
                ).scalar_one_or_none()

                max_proprietors = (
                    platform.max_proprietors if platform else 5
                )

                proprietor_count = db.scalar(
                    select(func.count())
                    .select_from(User)
                    .where(
                        User.role == UserRole.SUPER_ADMIN,
                        User.is_active.is_(True),
                    )
                )

                if proprietor_count >= max_proprietors:
                    raise HTTPException(
                        status_code=409,
                        detail="The maximum of five proprietors has been reached.",
                    )

                assigned_role = UserRole.SUPER_ADMIN

            else:
                assigned_role = UserRole.DATA_ENTRY

            # Create approved account.
            new_user = User(
                full_name=registration.full_name,
                email=registration.email,
                password_hash=registration.password_hash,
                role=assigned_role,
                is_active=True,
                is_verified=True,
            )

            db.add(new_user)
            db.flush()
            if assigned_role == UserRole.SUPER_ADMIN:
                ensure_proprietor_ledger(db, new_user)

            # Record approval activity.
            audit = AuditLog(
                actor_user_id=current_user.id,
                target_user_id=new_user.id,
                action="REGISTRATION_APPROVED",
                entity_type="USER",
                entity_id=str(new_user.id),
                details={
                    "requested_role": registration.requested_role,
                    "assigned_role": assigned_role.value,
                },
            )

            db.add(audit)

        else:
            # Record rejection activity.
            audit = AuditLog(
                actor_user_id=current_user.id,
                action="REGISTRATION_REJECTED",
                entity_type="REGISTRATION_REQUEST",
                entity_id=str(registration.id),
                details={
                    "requested_role": registration.requested_role,
                    "review_note": data.review_note,
                },
            )

            db.add(audit)

        # Update application status.
        registration.status = (
            "APPROVED"
            if data.decision == "APPROVE"
            else "REJECTED"
        )

        registration.reviewed_by = current_user.id
        registration.reviewed_at = datetime.now(timezone.utc)

        db.commit()

        return {
            "success": True,
            "message": (
                "Application approved successfully."
                if data.decision == "APPROVE"
                else "Application rejected successfully."
            ),
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        logger.exception("Registration review failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to review registration application.",
        )


# ============================================================
# CHANGE INITIAL PROPRIETOR EMAIL BEFORE VERIFICATION
# ============================================================

@router.post("/change-initial-email")
def change_initial_proprietor_email(
    data: ChangeInitialEmailRequest,
    db: Session = Depends(get_db),
):
    """
    Safely changes the existing unverified initial proprietor's email.
    Requires the existing email and password; preserves the same user ID
    and all related accounting records.
    """
    try:
        user = db.execute(
            select(User)
            .where(func.lower(User.email) == data.current_email)
            .with_for_update()
        ).scalar_one_or_none()

        # Keep credential errors generic.
        if (
            user is None
            or user.role != UserRole.SUPER_ADMIN
            or user.is_verified
            or not user.is_active
            or not verify_password(data.password, user.password_hash)
        ):
            raise HTTPException(
                status_code=401,
                detail="The current email or password is incorrect, or this account is not eligible for an email change.",
            )

        if data.new_email == user.email.lower():
            raise HTTPException(
                status_code=400,
                detail="The new email must be different from the current email.",
            )

        email_in_use = db.scalar(
            select(User.id).where(
                func.lower(User.email) == data.new_email,
                User.id != user.id,
            )
        )
        if email_in_use:
            raise HTTPException(
                status_code=409,
                detail="An account with the new email already exists.",
            )

        now = datetime.now(timezone.utc)
        old_email = user.email

        # Invalidate every unused verification token before issuing a new one.
        db.query(EmailVerificationToken).filter(
            EmailVerificationToken.user_id == user.id,
            EmailVerificationToken.consumed_at.is_(None),
        ).update(
            {EmailVerificationToken.consumed_at: now},
            synchronize_session=False,
        )

        raw_token = secrets.token_urlsafe(32)
        user.email = data.new_email
        user.is_verified = False

        db.add(
            EmailVerificationToken(
                user_id=user.id,
                token_hash=hashlib.sha256(
                    raw_token.encode("utf-8")
                ).hexdigest(),
                expires_at=now + timedelta(hours=24),
            )
        )

        db.add(
            AuditLog(
                actor_user_id=user.id,
                target_user_id=user.id,
                action="INITIAL_PROPRIETOR_EMAIL_CHANGED",
                entity_type="USER",
                entity_id=str(user.id),
                details={
                    "old_email": old_email,
                    "new_email": data.new_email,
                    "email_verified": False,
                },
            )
        )

        db.commit()

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        logger.exception("Initial proprietor email change failed.")
        raise HTTPException(
            status_code=500,
            detail="Unable to change the email address. Please try again.",
        )

    # Email delivery is attempted only after the transaction is committed.
    try:
        send_verification_email(
            recipient_email=user.email,
            full_name=user.full_name,
            verification_token=raw_token,
        )
        email_sent = True
    except Exception:
        logger.exception(
            "New initial proprietor verification email could not be delivered."
        )
        email_sent = False

    return {
        "success": True,
        "message": (
            "Email address updated. "
            + (
                "A new verification link has been sent."
                if email_sent
                else "Email delivery failed; use Resend verification email on the login page."
            )
        ),
        "email": user.email,
        "email_verification_required": True,
    }
