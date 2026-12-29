import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.dependencies import get_current_user, get_db
from app.models.project import Project
from app.models.transaction import FinancialTransaction
from app.models.account_holder import AccountHolder
from app.models.user import User, UserRole
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api/projects", tags=["Projects"])


def require(db: Session, user: User, permission: str) -> None:
    if not has_permission(db, user, permission):
        raise HTTPException(status_code=403, detail="You do not have permission to perform this action.")


def _resolve_proprietors(db: Session, ids: list[uuid.UUID]) -> list[User]:
    users = list(db.scalars(
        select(User).where(
            User.id.in_(ids),
            User.role == UserRole.SUPER_ADMIN,
            User.is_active.is_(True),
            User.is_verified.is_(True),
        )
    ).all())
    if len(users) != len(set(ids)):
        raise HTTPException(status_code=422, detail="Select only active, verified registered proprietors.")
    return users


def _with_financials(db: Session, project: Project):
    income, expense = db.execute(
        select(
            func.coalesce(func.sum(FinancialTransaction.amount).filter(FinancialTransaction.transaction_type == "income"), 0),
            func.coalesce(func.sum(FinancialTransaction.amount).filter(FinancialTransaction.transaction_type == "expense"), 0),
        ).where(FinancialTransaction.project_id == project.id)
    ).one()

    proprietor_financials = []
    for proprietor in project.proprietors:
        ledger = db.scalar(select(AccountHolder).where(AccountHolder.user_id == proprietor.id))
        if ledger:
            inc, exp = db.execute(
                select(
                    func.coalesce(func.sum(FinancialTransaction.amount).filter(FinancialTransaction.transaction_type == "income"), 0),
                    func.coalesce(func.sum(FinancialTransaction.amount).filter(FinancialTransaction.transaction_type == "expense"), 0),
                ).where(
                    FinancialTransaction.project_id == project.id,
                    FinancialTransaction.account_holder_id == ledger.id,
                )
            ).one()
        else:
            inc, exp = Decimal("0"), Decimal("0")
        proprietor_financials.append({
            "user_id": str(proprietor.id),
            "name": proprietor.full_name,
            "account_holder_id": str(ledger.id) if ledger else None,
            "received": inc,
            "spent": exp,
            "balance": inc - exp,
        })

    return {
        **{column.key: getattr(project, column.key) for column in Project.__table__.columns},
        "proprietor_ids": [p.id for p in project.proprietors],
        "proprietors": [{"id": p.id, "full_name": p.full_name, "email": p.email} for p in project.proprietors],
        "total_received": income,
        "total_expenditure": expense,
        "pending_from_client": max(Decimal("0"), project.budget - income),
        "project_cash_balance": income - expense,
        "proprietor_financials": proprietor_financials,
    }


@router.get("/proprietors")
def list_project_proprietors(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.view")
    users = db.scalars(
        select(User).where(
            User.role == UserRole.SUPER_ADMIN,
            User.is_active.is_(True),
            User.is_verified.is_(True),
        ).order_by(User.full_name.asc())
    ).all()
    return [{"id": u.id, "full_name": u.full_name, "email": u.email} for u in users]


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    q: str | None = Query(default=None, max_length=100),
    project_status: str | None = Query(default=None, alias="status"),
    project_type: str | None = None,
    proprietor_id: uuid.UUID | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require(db, user, "projects.view")
    stmt = select(Project).options(selectinload(Project.proprietors))
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(or_(Project.name.ilike(term), Project.client_name.ilike(term)))
    if project_status:
        stmt = stmt.where(Project.status == project_status)
    if project_type:
        stmt = stmt.where(Project.project_type == project_type)
    if proprietor_id:
        stmt = stmt.join(Project.proprietors).where(User.id == proprietor_id)
    records = list(db.scalars(stmt.distinct().order_by(Project.created_at.desc()).offset(skip).limit(limit)).all())
    return [_with_financials(db, project) for project in records]


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.create")
    data = payload.model_dump(exclude={"proprietor_ids"})
    project = Project(**data, proprietors=_resolve_proprietors(db, payload.proprietor_ids))
    db.add(project)
    db.commit()
    db.refresh(project)
    return _with_financials(db, project)


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.view")
    project = db.scalar(select(Project).options(selectinload(Project.proprietors)).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    return _with_financials(db, project)


@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(project_id: uuid.UUID, payload: ProjectUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.edit")
    project = db.scalar(select(Project).options(selectinload(Project.proprietors)).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    changes = payload.model_dump(exclude_unset=True)
    proprietor_ids = changes.pop("proprietor_ids", None)
    for key, value in changes.items():
        setattr(project, key, value)
    if proprietor_ids is not None:
        project.proprietors = _resolve_proprietors(db, proprietor_ids)
    db.commit()
    db.refresh(project)
    return _with_financials(db, project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.delete")
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    db.delete(project)
    db.commit()
