import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db
from app.models.project import Project
from app.models.transaction import FinancialTransaction
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api/projects", tags=["Projects"])


def _with_financials(db: Session, project: Project):
    totals = db.execute(select(
        func.coalesce(func.sum(FinancialTransaction.amount).filter(FinancialTransaction.transaction_type == "income"), 0),
        func.coalesce(func.sum(FinancialTransaction.amount).filter(FinancialTransaction.transaction_type == "expense"), 0),
    ).where(FinancialTransaction.project_id == project.id)).one()
    received, spent = totals
    return {**{column.key: getattr(project, column.key) for column in Project.__table__.columns},
            "total_received": received, "total_expenditure": spent,
            "pending_from_client": project.budget - received,
            "project_cash_balance": received - spent}


def require(db: Session, user: User, permission: str) -> None:
    if not has_permission(db, user, permission):
        raise HTTPException(status_code=403, detail="You do not have permission to perform this action.")


@router.get("", response_model=list[ProjectResponse])
def list_projects(q: str | None = Query(default=None, max_length=100),
                  project_status: str | None = Query(default=None, alias="status"),
                  project_type: str | None = Query(default=None),
                  skip: int = Query(default=0, ge=0), limit: int = Query(default=100, ge=1, le=500),
                  db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.view")
    stmt = select(Project)
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(or_(Project.name.ilike(term), Project.location.ilike(term),
                              Project.client_name.ilike(term), Project.description.ilike(term)))
    if project_status:
        stmt = stmt.where(Project.status == project_status)
    if project_type:
        stmt = stmt.where(Project.project_type == project_type)
    records = list(db.scalars(stmt.order_by(Project.created_at.desc()).offset(skip).limit(limit)).all())
    return [_with_financials(db, project) for project in records]


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.create")
    project = Project(**payload.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.view")
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    return _with_financials(db, project)


@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(project_id: uuid.UUID, payload: ProjectUpdate,
                   db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "projects.edit")
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    changes = payload.model_dump(exclude_unset=True)
    final_start = changes.get("start_date", project.start_date)
    final_deadline = changes.get("deadline", project.deadline)
    if final_start and final_deadline and final_deadline < final_start:
        raise HTTPException(status_code=422, detail="Deadline cannot be before the start date.")
    for key, value in changes.items():
        setattr(project, key, value)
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
