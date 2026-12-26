import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.user import User, UserRole
from app.models.registration import PlatformSettings
from app.models.audit_log import AuditLog
from app.schemas.user import UserResponse, UserStatusUpdate


router = APIRouter(
    prefix="/api/users",
    tags=["User Management"],
)

PROPRIETOR_LOCK_KEY = 741852963


def require_proprietor(current_user: User) -> None:
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only proprietors can manage users.",
        )


@router.get(
    "",
    response_model=list[UserResponse],
)
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_proprietor(current_user)

    users = db.scalars(
        select(User).order_by(User.created_at.desc())
    ).all()

    return users


@router.get(
    "/{user_id}",
    response_model=UserResponse,
)
def get_user(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_proprietor(current_user)

    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    return user


@router.patch(
    "/{user_id}/status",
    response_model=UserResponse,
)
def update_user_status(
    user_id: uuid.UUID,
    payload: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_proprietor(current_user)

    try:
        # Prevent a proprietor from disabling their own account.
        if user_id == current_user.id and not payload.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own account.",
            )

        # Serialize proprietor activation/deactivation operations.
        db.execute(
            text("SELECT pg_advisory_xact_lock(:lock_key)"),
            {"lock_key": PROPRIETOR_LOCK_KEY},
        )

        user = db.scalar(
            select(User)
            .where(User.id == user_id)
            .with_for_update()
        )

        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )

        if user.is_active == payload.is_active:
            db.commit()
            return user

        if payload.is_active and not user.is_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An unverified account cannot be activated.",
            )

        if user.role == UserRole.SUPER_ADMIN:
            settings = db.get(PlatformSettings, 1)

            max_proprietors = (
                settings.max_proprietors
                if settings is not None
                else 5
            )

            active_count = db.scalar(
                select(func.count())
                .select_from(User)
                .where(
                    User.role == UserRole.SUPER_ADMIN,
                    User.is_active.is_(True),
                )
            )

            if payload.is_active:
                if active_count >= max_proprietors:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            f"The maximum of {max_proprietors} "
                            "active proprietors has been reached."
                        ),
                    )

            else:
                if active_count <= 1:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=(
                            "The final active proprietor "
                            "cannot be deactivated."
                        ),
                    )

        old_status = user.is_active
        user.is_active = payload.is_active

        db.add(
            AuditLog(
                actor_user_id=current_user.id,
                target_user_id=user.id,
                action=(
                    "ACTIVATE_USER"
                    if payload.is_active
                    else "DEACTIVATE_USER"
                ),
                entity_type="USER",
                entity_id=str(user.id),
                details={
                    "old_status": old_status,
                    "new_status": payload.is_active,
                    "target_email": user.email,
                    "target_role": user.role.value,
                },
            )
        )

        db.commit()
        db.refresh(user)

        return user

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise