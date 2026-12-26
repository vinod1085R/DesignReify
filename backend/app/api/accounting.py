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
from app.schemas.accounting import (AccountHolderCreate, AccountHolderUpdate, AccountHolderResponse,
                                    TransactionCreate, TransactionUpdate, TransactionResponse)
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api", tags=["Accounting"])

def require(db: Session, user: User, key: str):
    if not has_permission(db, user, key):
        raise HTTPException(status_code=403, detail="You do not have permission to perform this action.")

@router.get("/account-holders", response_model=list[AccountHolderResponse])
def list_holders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.view")
    return list(db.scalars(select(AccountHolder).order_by(AccountHolder.name)).all())

@router.post("/account-holders", response_model=AccountHolderResponse, status_code=status.HTTP_201_CREATED)
def create_holder(payload: AccountHolderCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.create")
    holder = AccountHolder(name=payload.name.strip(), notes=payload.notes)
    db.add(holder)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account holder with this name already exists.")
    db.refresh(holder)
    return holder

@router.patch("/account-holders/{holder_id}", response_model=AccountHolderResponse)
def update_holder(holder_id: uuid.UUID, payload: AccountHolderUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.edit")
    holder = db.get(AccountHolder, holder_id)
    if holder is None: raise HTTPException(status_code=404, detail="Account holder not found.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(holder, key, value.strip() if key == "name" and value else value)
    db.commit(); db.refresh(holder)
    return holder

@router.get("/transactions", response_model=list[TransactionResponse])
def list_transactions(project_id: uuid.UUID | None = None, account_holder_id: uuid.UUID | None = None,
                       transaction_type: str | None = Query(default=None, pattern="^(income|expense)$"),
                       start_date: date | None = None, end_date: date | None = None,
                       skip: int = 0, limit: int = Query(default=500, ge=1, le=2000),
                       db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.view")
    stmt = select(FinancialTransaction)
    if project_id: stmt = stmt.where(FinancialTransaction.project_id == project_id)
    if account_holder_id: stmt = stmt.where(FinancialTransaction.account_holder_id == account_holder_id)
    if transaction_type: stmt = stmt.where(FinancialTransaction.transaction_type == transaction_type)
    if start_date: stmt = stmt.where(FinancialTransaction.transaction_date >= start_date)
    if end_date: stmt = stmt.where(FinancialTransaction.transaction_date <= end_date)
    return list(db.scalars(stmt.order_by(FinancialTransaction.transaction_date.desc(), FinancialTransaction.created_at.desc()).offset(skip).limit(limit)).all())

@router.post("/transactions", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(payload: TransactionCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.create")
    if payload.project_id and db.get(Project, payload.project_id) is None: raise HTTPException(status_code=404, detail="Project not found.")
    if payload.account_holder_id and db.get(AccountHolder, payload.account_holder_id) is None: raise HTTPException(status_code=404, detail="Account holder not found.")
    item = FinancialTransaction(**payload.model_dump())
    db.add(item); db.commit(); db.refresh(item)
    return item

@router.patch("/transactions/{transaction_id}", response_model=TransactionResponse)
def update_transaction(transaction_id: uuid.UUID, payload: TransactionUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.edit")
    item = db.get(FinancialTransaction, transaction_id)
    if item is None: raise HTTPException(status_code=404, detail="Transaction not found.")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("project_id") and db.get(Project, changes["project_id"]) is None: raise HTTPException(status_code=404, detail="Project not found.")
    if changes.get("account_holder_id") and db.get(AccountHolder, changes["account_holder_id"]) is None: raise HTTPException(status_code=404, detail="Account holder not found.")
    for key, value in changes.items(): setattr(item, key, value)
    db.commit(); db.refresh(item)
    return item

@router.delete("/transactions/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(transaction_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.delete")
    item = db.get(FinancialTransaction, transaction_id)
    if item is None: raise HTTPException(status_code=404, detail="Transaction not found.")
    db.delete(item); db.commit()

@router.get("/accounting/summary")
def accounting_summary(project_id: uuid.UUID | None = None, account_holder_id: uuid.UUID | None = None,
                       start_date: date | None = None, end_date: date | None = None,
                       db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "accounts.view")
    def total(kind):
        stmt = select(func.coalesce(func.sum(FinancialTransaction.amount), 0)).where(FinancialTransaction.transaction_type == kind)
        if project_id: stmt = stmt.where(FinancialTransaction.project_id == project_id)
        if account_holder_id: stmt = stmt.where(FinancialTransaction.account_holder_id == account_holder_id)
        if start_date: stmt = stmt.where(FinancialTransaction.transaction_date >= start_date)
        if end_date: stmt = stmt.where(FinancialTransaction.transaction_date <= end_date)
        return Decimal(str(db.scalar(stmt) or 0))
    income, expense = total("income"), total("expense")
    return {"total_income": income, "total_expense": expense, "net_balance": income-expense}
