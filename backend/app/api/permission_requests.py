from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_current_user

from app.models import (
    User,
    UserRole,
    PermissionRequest,
    UserPermission,
    AuditLog,
)

from app.core.permissions import ALL_PERMISSIONS, WORKER_REQUESTABLE_PERMISSIONS

from app.schemas.permission_request import (
    PermissionRequestCreate,
    PermissionRequestReview,
    PermissionRequestResponse,
)

from app.services.permission_service import (
    get_user_permissions,
    update_user_permission,
)


router = APIRouter(
    prefix="/api/permission-requests",
    tags=["Permission Requests"],
)


def build_response(request: PermissionRequest, user: User):
    return PermissionRequestResponse(
        id=request.id,
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        permission_key=request.permission_key,
        permission_label=ALL_PERMISSIONS.get(
            request.permission_key,
            request.permission_key,
        ),
        reason=request.reason,
        status=request.status,
        reviewed_by=request.reviewed_by,
        reviewed_at=request.reviewed_at,
        review_note=request.review_note,
        created_at=request.created_at,
    )


# ==========================================================
# WORKER: SUBMIT PERMISSION REQUEST
# ==========================================================

@router.post(
    "",
    response_model=PermissionRequestResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_permission_request(
    data: PermissionRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.DATA_ENTRY:
        raise HTTPException(
            status_code=403,
            detail="Only workers can request additional permissions.",
        )

    if data.permission_key not in WORKER_REQUESTABLE_PERMISSIONS:
        raise HTTPException(
            status_code=400,
            detail="Invalid permission selected.",
        )

    current_permissions = get_user_permissions(db, current_user)

    if current_permissions.get(data.permission_key, False):
        raise HTTPException(
            status_code=409,
            detail="You already have this permission.",
        )

    request = PermissionRequest(
        user_id=current_user.id,
        permission_key=data.permission_key,
        reason=data.reason,
        status="PENDING",
    )

    db.add(request)

    try:
        db.commit()
        db.refresh(request)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="You already have a pending request for this permission.",
        )

    return build_response(request, current_user)


# ==========================================================
# WORKER: VIEW OWN REQUESTS
# ==========================================================

@router.get(
    "/mine",
    response_model=list[PermissionRequestResponse],
)
def get_my_permission_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.DATA_ENTRY:
        raise HTTPException(
            status_code=403,
            detail="Only workers can view worker permission requests.",
        )

    requests = db.scalars(
        select(PermissionRequest)
        .where(PermissionRequest.user_id == current_user.id)
        .order_by(PermissionRequest.created_at.desc())
    ).all()

    return [
        build_response(request, current_user)
        for request in requests
    ]


# ==========================================================
# PROPRIETOR: VIEW PERMISSION REQUESTS
# ==========================================================

@router.get(
    "",
    response_model=list[PermissionRequestResponse],
)
def get_all_permission_requests(
    request_status: str | None = Query(
        default="PENDING",
        alias="status",
        pattern="^(PENDING|APPROVED|REJECTED)$",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Only proprietors can view all permission requests.",
        )

    query = (
        select(PermissionRequest, User)
        .join(User, PermissionRequest.user_id == User.id)
        .order_by(PermissionRequest.created_at.desc())
    )

    if request_status:
        query = query.where(
            PermissionRequest.status == request_status
        )

    results = db.execute(query).all()

    return [
        build_response(request, user)
        for request, user in results
    ]


# ==========================================================
# PROPRIETOR: APPROVE OR REJECT REQUEST
# ==========================================================

@router.post(
    "/{request_id}/review",
    response_model=PermissionRequestResponse,
)
def review_permission_request(
    request_id: UUID,
    data: PermissionRequestReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Only proprietors can review permission requests.",
        )

    request = db.scalar(
        select(PermissionRequest)
        .where(PermissionRequest.id == request_id)
        .with_for_update()
    )

    if request is None:
        raise HTTPException(
            status_code=404,
            detail="Permission request not found.",
        )

    if request.status != "PENDING":
        raise HTTPException(
            status_code=409,
            detail="This permission request has already been reviewed.",
        )

    if request.user_id == current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot approve your own permission request.",
        )

    target_user = db.get(User, request.user_id)

    if target_user is None:
        raise HTTPException(
            status_code=404,
            detail="The requesting user no longer exists.",
        )

    if target_user.role != UserRole.DATA_ENTRY:
        raise HTTPException(
            status_code=400,
            detail="Permission requests are only available to workers.",
        )

    if request.permission_key not in ALL_PERMISSIONS:
        raise HTTPException(
            status_code=400,
            detail="The requested permission is no longer valid.",
        )

    try:
        if data.decision == "APPROVE":

            if not target_user.is_active or not target_user.is_verified:
                raise HTTPException(
                    status_code=409,
                    detail="Cannot grant permissions to an inactive or unverified worker.",
                )

            update_user_permission(
                db=db,
                target_user=target_user,
                permission_key=request.permission_key,
                is_enabled=True,
                updated_by=current_user,
            )

            request.status = "APPROVED"
            action = "APPROVE_PERMISSION_REQUEST"

        else:
            request.status = "REJECTED"
            action = "REJECT_PERMISSION_REQUEST"

        request.reviewed_by = current_user.id
        request.reviewed_at = datetime.now(timezone.utc)
        request.review_note = data.review_note

        audit_entry = AuditLog(
            actor_user_id=current_user.id,
            target_user_id=target_user.id,
            action=action,
            entity_type="PERMISSION_REQUEST",
            entity_id=str(request.id),
            details={
                "permission_key": request.permission_key,
                "decision": data.decision,
                "review_note": data.review_note,
            },
        )

        db.add(audit_entry)
        db.commit()
        db.refresh(request)

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise

    return build_response(request, target_user)


# ==========================================================
# DELETE REQUEST FROM HISTORY
# Workers may delete only their own request; proprietors may
# clean up request history for any worker.
# ==========================================================

@router.delete("/{request_id}")
def delete_permission_request(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    request = db.get(PermissionRequest, request_id)
    if request is None:
        raise HTTPException(status_code=404, detail="Permission request not found.")

    is_owner = request.user_id == current_user.id
    is_proprietor = current_user.role == UserRole.SUPER_ADMIN
    if not is_owner and not is_proprietor:
        raise HTTPException(status_code=403, detail="You can delete only your own permission requests.")

    db.add(AuditLog(
        actor_user_id=current_user.id,
        target_user_id=request.user_id,
        action="DELETE_PERMISSION_REQUEST",
        entity_type="PERMISSION_REQUEST",
        entity_id=str(request.id),
        details={"permission_key": request.permission_key, "status": request.status},
    ))
    db.delete(request)
    db.commit()
    return {"success": True, "message": "Permission request removed from history."}
