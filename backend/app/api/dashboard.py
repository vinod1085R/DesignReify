from datetime import date as current_date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.api.dependencies import get_current_user, get_db
from app.models.account_holder import AccountHolder
from app.models.project import Project
from app.models.transaction import FinancialTransaction
from app.models.user import User
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/overview")
def overview(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not has_permission(db, user, "dashboard.view"):
        raise HTTPException(status_code=403, detail="You do not have permission to view the dashboard.")

    can_view_accounts = has_permission(db, user, "accounts.view")
    income = (db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == "income")) or 0) if can_view_accounts else 0
    expense = (db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == "expense")) or 0) if can_view_accounts else 0

    holders = list(db.scalars(select(AccountHolder).order_by(AccountHolder.name)).all()) if can_view_accounts else []
    holder_rows = []
    for holder in holders:
        if holder.name.strip().casefold() == "company":
            holder_income, holder_expense = income, expense
            display_name = "Company · Consolidated"
        else:
            holder_income = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.account_holder_id == holder.id, FinancialTransaction.transaction_type == "income")) or 0
            holder_expense = db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.account_holder_id == holder.id, FinancialTransaction.transaction_type == "expense")) or 0
            display_name = holder.name
        holder_rows.append({"id": str(holder.id), "name": display_name, "total_income": holder_income, "total_expense": holder_expense, "net_balance": holder_income-holder_expense})

    total_budget = db.scalar(select(func.coalesce(func.sum(Project.budget), 0))) or 0
    project_income = (db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == "income", FinancialTransaction.project_id.is_not(None))) or 0) if can_view_accounts else 0
    outstanding_total = max(0, total_budget-project_income) if can_view_accounts else 0

    projects = list(db.scalars(select(Project).order_by(Project.created_at.desc())).all())
    project_rows = []
    for project in projects:
        received = (db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.project_id == project.id, FinancialTransaction.transaction_type == "income")) or 0) if can_view_accounts else 0
        spent = (db.scalar(select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.project_id == project.id, FinancialTransaction.transaction_type == "expense")) or 0) if can_view_accounts else 0
        project_rows.append({"id": str(project.id), "name": project.name, "client_name": project.client_name, "status": project.status, "progress": project.progress, "budget": project.budget, "total_received": received, "total_expenditure": spent, "pending_from_client": max(0, project.budget-received), "project_cash_balance": received-spent})

    monthly_rows = db.execute(
        select(
            func.extract("month", FinancialTransaction.transaction_date).label("month"),
            FinancialTransaction.transaction_type,
            func.sum(FinancialTransaction.amount).label("amount"),
        )
        .where(func.extract("year", FinancialTransaction.transaction_date) == current_date.today().year)
        .group_by(func.extract("month", FinancialTransaction.transaction_date), FinancialTransaction.transaction_type)
    ).all() if can_view_accounts else []
    monthly_map = {month: {"income": 0, "expense": 0} for month in range(1, 13)}
    for month, kind, amount in monthly_rows:
        monthly_map[int(month)][kind] = float(amount or 0)
    monthly_financials = [
        {"month": month, "income": monthly_map[month]["income"], "expense": monthly_map[month]["expense"]}
        for month in range(1, 13)
    ]

    recent = list(db.scalars(select(FinancialTransaction).order_by(FinancialTransaction.transaction_date.desc(), FinancialTransaction.created_at.desc()).limit(8)).all()) if can_view_accounts else []
    return {
        "summary": {"total_income": income, "total_expense": expense, "net_balance": income-expense},
        "account_holders": holder_rows,
        "projects": project_rows,
        "recent_transactions": [{"id": str(row.id), "category": row.category, "transaction_type": row.transaction_type, "amount": row.amount, "transaction_date": row.transaction_date, "description": row.description} for row in recent],
        "outstanding_total": outstanding_total,
        "monthly_financials": monthly_financials
    }
