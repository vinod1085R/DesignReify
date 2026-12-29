from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user
from app.models.user import User, UserRole
from app.models.audit_log import AuditLog
from app.schemas.permission import (
    PermissionUpdate,
    UserPermissionsResponse,
)
from app.services.permission_service import (
    get_user_permissions,
    update_user_permission,
)


router = APIRouter(
    prefix="/api/permissions",
    tags=["Permissions"],
)


# --------------------------------------------------
# GET CURRENT WORKER PERMISSIONS
# --------------------------------------------------

@router.get(
    "/me",
    response_model=UserPermissionsResponse,
)
def read_my_permissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Allow a signed-in worker to read only their own approved permissions."""
    if current_user.role != UserRole.DATA_ENTRY:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This endpoint is for worker accounts.",
        )

    return UserPermissionsResponse(
        user_id=str(current_user.id),
        permissions=get_user_permissions(db, current_user),
    )


# --------------------------------------------------
# GET USER PERMISSIONS
# --------------------------------------------------

@router.get(
    "/{user_id}",
    response_model=UserPermissionsResponse,
)
def read_user_permissions(
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve the permissions assigned to a DATA_ENTRY account.

    Only SUPER_ADMIN users can view another user's permissions.
    """

    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only proprietors can manage user permissions.",
        )

    target_user = db.get(User, user_id)

    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    permissions = get_user_permissions(db, target_user)

    return UserPermissionsResponse(
        user_id=str(target_user.id),
        permissions=permissions,
    )


# --------------------------------------------------
# UPDATE USER PERMISSION
# --------------------------------------------------

@router.put(
    "/{user_id}",
    response_model=UserPermissionsResponse,
)
def change_user_permission(
    user_id: UUID,
    permission_data: PermissionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Enable or disable an individual permission
    for a DATA_ENTRY account.

    Only SUPER_ADMIN users can change permissions.
    """

    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only proprietors can change user permissions.",
        )

    target_user = db.get(User, user_id)

    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    if target_user.role != UserRole.DATA_ENTRY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Permissions can only be customised for DATA_ENTRY accounts.",
        )

    try:
        update_user_permission(
            db=db,
            target_user=target_user,
            permission_key=permission_data.permission_key,
            is_enabled=permission_data.is_enabled,
            updated_by=current_user,
        )

        # Record the permission change.
        audit_entry = AuditLog(
            actor_user_id=current_user.id,
            target_user_id=target_user.id,
            action="UPDATE_PERMISSION",
            entity_type="USER_PERMISSION",
            entity_id=str(target_user.id),
            details={
                "permission_key": permission_data.permission_key,
                "is_enabled": permission_data.is_enabled,
            },
        )

        db.add(audit_entry)
        db.commit()

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )

    except Exception:
        db.rollback()
        raise

    return UserPermissionsResponse(
        user_id=str(target_user.id),
        permissions=get_user_permissions(db, target_user),
    )