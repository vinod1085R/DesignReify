from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.dependencies import get_current_user, get_db
from app.models.account_holder import AccountHolder
from app.models.project import Project
from app.models.transaction import FinancialTransaction
from app.models.user import User
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api/reports", tags=["Reports"])

@router.get("/data")
def report_data(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not has_permission(db, user, "reports.view"):
        raise HTTPException(status_code=403, detail="You do not have permission to view reports.")
    holders = list(db.scalars(select(AccountHolder).order_by(AccountHolder.name)).all())
    projects = list(db.scalars(select(Project).order_by(Project.name)).all())
    transactions = list(db.scalars(select(FinancialTransaction).order_by(FinancialTransaction.transaction_date.desc(), FinancialTransaction.created_at.desc()).limit(5000)).all())
    return {
        "account_holders": [{"id": h.id, "name": h.name, "is_active": h.is_active} for h in holders],
        "projects": [{"id": p.id, "name": p.name} for p in projects],
        "transactions": [{"id": t.id, "project_id": t.project_id, "account_holder_id": t.account_holder_id, "transaction_type": t.transaction_type, "category": t.category, "amount": t.amount, "transaction_date": t.transaction_date, "description": t.description} for t in transactions],
    }
