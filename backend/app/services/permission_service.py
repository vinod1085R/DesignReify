from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import ALL_PERMISSIONS
from app.models.user import User, UserRole
from app.models.permission import UserPermission


def has_permission(
    db: Session,
    user: User,
    permission_key: str,
) -> bool:
    """
    Check whether a user is authorized to perform an action.

    SUPER_ADMIN:
        Has all proprietor permissions.

    DATA_ENTRY:
        Has no permissions by default.
        Permissions must be explicitly approved by a proprietor.
    """

    if permission_key not in ALL_PERMISSIONS:
        return False

    if not user.is_active or not user.is_verified:
        return False

    if user.role == UserRole.SUPER_ADMIN:
        return True

    if user.role != UserRole.DATA_ENTRY:
        return False

    permission = db.scalar(
        select(UserPermission).where(
            UserPermission.user_id == user.id,
            UserPermission.permission_key == permission_key,
        )
    )

    return permission is not None and permission.is_enabled


def get_user_permissions(
    db: Session,
    user: User,
) -> dict[str, bool]:

    if not user.is_active or not user.is_verified:
        return {
            key: False
            for key in ALL_PERMISSIONS
        }

    if user.role == UserRole.SUPER_ADMIN:
        return {
            key: True
            for key in ALL_PERMISSIONS
        }

    overrides = db.scalars(
        select(UserPermission).where(
            UserPermission.user_id == user.id
        )
    ).all()

    # Workers receive no permissions by default.
    result = {
        key: False
        for key in ALL_PERMISSIONS
    }

    for override in overrides:
        if override.permission_key in result:
            result[override.permission_key] = override.is_enabled

    return result


def update_user_permission(
    db: Session,
    target_user: User,
    permission_key: str,
    is_enabled: bool,
    updated_by: User,
) -> UserPermission:

    if updated_by.role != UserRole.SUPER_ADMIN:
        raise PermissionError(
            "Only proprietors can manage user permissions."
        )

    if target_user.role != UserRole.DATA_ENTRY:
        raise PermissionError(
            "Permissions can only be modified for worker accounts."
        )

    if permission_key not in ALL_PERMISSIONS:
        raise ValueError("Invalid permission key.")

    permission = db.scalar(
        select(UserPermission).where(
            UserPermission.user_id == target_user.id,
            UserPermission.permission_key == permission_key,
        )
    )

    if permission is None:
        permission = UserPermission(
            user_id=target_user.id,
            permission_key=permission_key,
            is_enabled=is_enabled,
            updated_by=updated_by.id,
        )

        db.add(permission)

    else:
        permission.is_enabled = is_enabled
        permission.updated_by = updated_by.id

    db.flush()

    return permission