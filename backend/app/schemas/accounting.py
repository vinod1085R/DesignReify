import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class AccountHolderCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    notes: str | None = None

class AccountHolderUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    notes: str | None = None
    is_active: bool | None = None

class AccountHolderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    notes: str | None
    is_active: bool
    created_at: datetime

TransactionType = Literal["income", "expense"]

class TransactionCreate(BaseModel):
    project_id: uuid.UUID | None = None
    account_holder_id: uuid.UUID | None = None
    transaction_type: TransactionType
    category: str = Field(min_length=2, max_length=120)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    transaction_date: date
    description: str | None = None
    reference: str | None = Field(default=None, max_length=120)

class TransactionUpdate(BaseModel):
    project_id: uuid.UUID | None = None
    account_holder_id: uuid.UUID | None = None
    transaction_type: TransactionType | None = None
    category: str | None = Field(default=None, min_length=2, max_length=120)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    transaction_date: date | None = None
    description: str | None = None
    reference: str | None = Field(default=None, max_length=120)

class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    project_id: uuid.UUID | None
    account_holder_id: uuid.UUID | None
    transaction_type: str
    category: str
    amount: Decimal
    transaction_date: date
    description: str | None
    reference: str | None
    created_at: datetime
