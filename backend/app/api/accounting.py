import uuid
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db
from app.models.account_holder import AccountHolder
from app.models.project import Project
from app.models.transaction import FinancialTransaction
from app.models.user import User
from app.schemas.accounting import (
    AccountHolderResponse, TransactionCreate, TransactionUpdate, TransactionResponse,
)
from app.services.ledger_service import ensure_company_ledger, ensure_proprietor_ledger
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api", tags=["Accounting"])


def require(db: Session, user: User, key: str):
    if not has_permission(db, user, key):
        raise HTTPException(status_code=403, detail="You do not have permission to perform this action.")


@router.get("/account-holders", response_model=list[AccountHolderResponse])
def list_holders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.view")
    ensure_company_ledger(db)
    proprietors = db.scalars(
        select(User).where(User.role == "SUPER_ADMIN").order_by(User.full_name)
    ).all()
    for proprietor in proprietors:
        ensure_proprietor_ledger(db, proprietor)
    db.commit()
    return list(db.scalars(
        select(AccountHolder).where(AccountHolder.ledger_type.in_(["PROPRIETOR", "COMPANY"]))
        .order_by(AccountHolder.ledger_type, AccountHolder.name)
    ).all())


@router.get("/transactions", response_model=list[TransactionResponse])
def list_transactions(
    project_id: uuid.UUID | None = None,
    account_holder_id: uuid.UUID | None = None,
    transaction_type: str | None = Query(default=None, pattern="^(income|expense)$"),
    payment_mode: str | None = Query(default=None, pattern="^(cash|online)$"),
    payment_method: str | None = Query(default=None, pattern="^(cash|bank_transfer|upi|neft)$"),
    start_date: date | None = None,
    end_date: date | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require(db, user, "accounts.view")
    stmt = select(FinancialTransaction)
    if project_id:
        stmt = stmt.where(FinancialTransaction.project_id == project_id)
    if account_holder_id:
        stmt = stmt.where(FinancialTransaction.account_holder_id == account_holder_id)
    if transaction_type:
        stmt = stmt.where(FinancialTransaction.transaction_type == transaction_type)
    if payment_mode:
        stmt = stmt.where(FinancialTransaction.payment_mode == payment_mode)
    if payment_method:
        stmt = stmt.where(FinancialTransaction.payment_method == payment_method)
    if start_date:
        stmt = stmt.where(FinancialTransaction.transaction_date >= start_date)
    if end_date:
        stmt = stmt.where(FinancialTransaction.transaction_date <= end_date)
    return list(db.scalars(stmt.order_by(
        FinancialTransaction.transaction_date.desc(), FinancialTransaction.created_at.desc()
    ).offset(skip).limit(limit)).all())


def _validate_transaction_ledger(db: Session, holder_id: uuid.UUID | None):
    if not holder_id:
        raise HTTPException(status_code=422, detail="Every transaction must belong to a proprietor or Company ledger.")
    holder = db.get(AccountHolder, holder_id)
    if holder is None or not holder.is_active or holder.ledger_type not in {"PROPRIETOR", "COMPANY"}:
        raise HTTPException(status_code=422, detail="Select an active proprietor or Company ledger.")
    return holder


@router.post("/transactions", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(payload: TransactionCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.create")
    if payload.project_id and db.get(Project, payload.project_id) is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    _validate_transaction_ledger(db, payload.account_holder_id)
    item = FinancialTransaction(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/transactions/{transaction_id}", response_model=TransactionResponse)
def update_transaction(transaction_id: uuid.UUID, payload: TransactionUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.edit")
    item = db.get(FinancialTransaction, transaction_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    changes = payload.model_dump(exclude_unset=True)
    if "project_id" in changes and changes["project_id"] and db.get(Project, changes["project_id"]) is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    final_holder_id = changes.get("account_holder_id", item.account_holder_id)
    if final_holder_id is not None:
        _validate_transaction_ledger(db, final_holder_id)
    final_mode = changes.get("payment_mode", item.payment_mode)
    final_method = changes.get("payment_method", item.payment_method)
    if (final_mode == "cash" and final_method != "cash") or (final_mode == "online" and final_method not in {"bank_transfer", "upi", "neft"}):
        raise HTTPException(status_code=422, detail="Payment mode and payment method do not match.")
    for key, value in changes.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/transactions/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(transaction_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.delete")
    item = db.get(FinancialTransaction, transaction_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    db.delete(item)
    db.commit()


@router.get("/accounting/summary")
def accounting_summary(
    project_id: uuid.UUID | None = None,
    account_holder_id: uuid.UUID | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require(db, user, "accounts.view")

    def base_stmt():
        stmt = select(FinancialTransaction).where(FinancialTransaction.account_holder_id.is_not(None))
        if project_id:
            stmt = stmt.where(FinancialTransaction.project_id == project_id)
        if account_holder_id:
            stmt = stmt.where(FinancialTransaction.account_holder_id == account_holder_id)
        if start_date:
            stmt = stmt.where(FinancialTransaction.transaction_date >= start_date)
        if end_date:
            stmt = stmt.where(FinancialTransaction.transaction_date <= end_date)
        return stmt

    def total(kind, mode=None):
        stmt = select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(
            FinancialTransaction.transaction_type == kind,
            FinancialTransaction.account_holder_id.is_not(None),
        )
        if project_id:
            stmt = stmt.where(FinancialTransaction.project_id == project_id)
        if account_holder_id:
            stmt = stmt.where(FinancialTransaction.account_holder_id == account_holder_id)
        if start_date:
            stmt = stmt.where(FinancialTransaction.transaction_date >= start_date)
        if end_date:
            stmt = stmt.where(FinancialTransaction.transaction_date <= end_date)
        if mode == "cash":
            stmt = stmt.where(FinancialTransaction.payment_mode == "cash")
        elif mode == "online":
            stmt = stmt.where(FinancialTransaction.payment_mode == "online")
        return Decimal(str(db.scalar(stmt) or 0))

    income, expense = total("income"), total("expense")
    cash_received, cash_spent = total("income", "cash"), total("expense", "cash")
    online_received, online_spent = total("income", "online"), total("expense", "online")
    return {
        "total_income": income,
        "total_expense": expense,
        "net_balance": income - expense,
        "cash_received": cash_received,
        "cash_spent": cash_spent,
        "online_received": online_received,
        "online_spent": online_spent,
    }
