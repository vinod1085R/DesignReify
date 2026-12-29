from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import ALL_PERMISSIONS, WORKER_REQUESTABLE_PERMISSIONS
from app.models.user import User, UserRole
from app.models.permission import UserPermission

WORKER_RESTRICTED_PERMISSIONS = {
    "users.view", "users.create", "users.edit", "users.deactivate",
    "users.manage_permissions", "security.view_audit_logs",
    "billing.view", "billing.create", "billing.edit", "billing.delete",
}

# Existing API permission checks are mapped to a small set of module approvals.
PERMISSION_TO_MODULE = {
    "dashboard.view": "dashboard.view",
    "projects.view": "projects.access",
    "projects.create": "projects.access",
    "projects.edit": "projects.access",
    "projects.delete": "projects.access",
    "accounts.view": "accounts.access",
    "accounts.create": "transactions.access",
    "accounts.edit": "transactions.access",
    "accounts.correct": "transactions.access",
    "accounts.delete": "transactions.access",
    "billing.view": "billing.access",
    "billing.create": "billing.access",
    "billing.edit": "billing.access",
    "billing.delete": "billing.access",
}

def _enabled_keys(db: Session, user: User) -> set[str]:
    rows = db.scalars(select(UserPermission).where(UserPermission.user_id == user.id)).all()
    return {row.permission_key for row in rows if row.is_enabled}

def has_permission(db: Session, user: User, permission_key: str) -> bool:
    if permission_key not in ALL_PERMISSIONS or not user.is_active or not user.is_verified:
        return False
    if user.role == UserRole.SUPER_ADMIN:
        return True
    if user.role != UserRole.DATA_ENTRY or permission_key in WORKER_RESTRICTED_PERMISSIONS:
        return False
    enabled = _enabled_keys(db, user)
    module_key = PERMISSION_TO_MODULE.get(permission_key, permission_key)
    # Compatibility: previously approved individual CRUD permissions continue working.
    return module_key in enabled or permission_key in enabled or (
        permission_key == "dashboard.view"
    )

def get_user_permissions(db: Session, user: User) -> dict[str, bool]:
    if not user.is_active or not user.is_verified:
        return {key: False for key in ALL_PERMISSIONS}
    if user.role == UserRole.SUPER_ADMIN:
        return {key: True for key in ALL_PERMISSIONS}
    if user.role != UserRole.DATA_ENTRY:
        return {key: False for key in ALL_PERMISSIONS}
    enabled = _enabled_keys(db, user)
    result = {}
    for key in ALL_PERMISSIONS:
        module_key = PERMISSION_TO_MODULE.get(key, key)
        result[key] = key not in WORKER_RESTRICTED_PERMISSIONS and (
            module_key in enabled or key in enabled or key == "dashboard.view" or (key == "accounts.view" and "transactions.access" in enabled)
        )
    return result

def update_user_permission(db: Session, target_user: User, permission_key: str,
                           is_enabled: bool, updated_by: User) -> UserPermission:
    if updated_by.role != UserRole.SUPER_ADMIN:
        raise PermissionError("Only proprietors can manage user permissions.")
    if target_user.role != UserRole.DATA_ENTRY:
        raise PermissionError("Permissions can only be modified for worker accounts.")
    if permission_key not in ALL_PERMISSIONS:
        raise ValueError("Invalid permission key.")
    if permission_key in WORKER_RESTRICTED_PERMISSIONS and is_enabled:
        raise PermissionError("Administrative permissions cannot be granted to workers.")
    permission = db.scalar(select(UserPermission).where(
        UserPermission.user_id == target_user.id,
        UserPermission.permission_key == permission_key,
    ))
    if permission is None:
        permission = UserPermission(user_id=target_user.id, permission_key=permission_key,
                                    is_enabled=is_enabled, updated_by=updated_by.id)
        db.add(permission)
    else:
        permission.is_enabled = is_enabled
        permission.updated_by = updated_by.id
    db.flush()
    return permission
