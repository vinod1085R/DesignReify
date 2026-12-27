from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.api.dependencies import get_current_user, get_db
from app.models.project import Project
from app.models.transaction import FinancialTransaction
from app.models.user import User
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

@router.get("/overview")
def overview(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not has_permission(db, user, "dashboard.view"):
        raise HTTPException(status_code=403, detail="You do not have permission to view the dashboard.")
    income = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == "income")) or 0
    expense = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == "expense")) or 0
    total_budget = db.scalar(select(func.coalesce(func.sum(Project.budget), 0))) or 0
    project_income = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == "income", FinancialTransaction.project_id.is_not(None))) or 0
    outstanding_total = total_budget - project_income
    projects = list(db.scalars(select(Project).order_by(Project.created_at.desc()).limit(8)).all())
    project_rows = []
    for project in projects:
        received = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.project_id == project.id, FinancialTransaction.transaction_type == "income")) or 0
        spent = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.project_id == project.id, FinancialTransaction.transaction_type == "expense")) or 0
        project_rows.append({"id": project.id, "name": project.name, "client_name": project.client_name, "status": project.status, "progress": project.progress, "budget": project.budget, "total_received": received, "total_expenditure": spent, "pending_from_client": project.budget-received, "project_cash_balance": received-spent})
    recent = list(db.scalars(select(FinancialTransaction).order_by(FinancialTransaction.transaction_date.desc(), FinancialTransaction.created_at.desc()).limit(6)).all())
    return {"summary": {"total_income": income, "total_expense": expense, "net_balance": income-expense},
            "projects": project_rows,
            "recent_transactions": [{"id": row.id, "category": row.category, "transaction_type": row.transaction_type, "amount": row.amount, "transaction_date": row.transaction_date, "description": row.description} for row in recent],
            "outstanding_total": outstanding_total}
