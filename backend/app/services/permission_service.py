from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import ALL_PERMISSIONS
from app.models.user import User, UserRole
from app.models.permission import UserPermission


# Workers can use all normal business modules.
# Only administrative and security controls are restricted.
WORKER_RESTRICTED_PERMISSIONS = {
    "users.view",
    "users.create",
    "users.edit",
    "users.deactivate",
    "users.manage_permissions",
    "security.view_audit_logs",
}


def has_permission(
    db: Session,
    user: User,
    permission_key: str,
) -> bool:
    if permission_key not in ALL_PERMISSIONS:
        return False

    if not user.is_active or not user.is_verified:
        return False

    if user.role == UserRole.SUPER_ADMIN:
        return True

    if user.role == UserRole.DATA_ENTRY:
        return permission_key not in WORKER_RESTRICTED_PERMISSIONS

    return False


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

    if user.role == UserRole.DATA_ENTRY:
        return {
            key: key not in WORKER_RESTRICTED_PERMISSIONS
            for key in ALL_PERMISSIONS
        }

    return {
        key: False
        for key in ALL_PERMISSIONS
    }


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

    if permission_key in WORKER_RESTRICTED_PERMISSIONS and is_enabled:
        raise PermissionError(
            "Administrative permissions cannot be granted to workers."
        )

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