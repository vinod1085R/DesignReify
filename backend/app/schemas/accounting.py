import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class AccountHolderCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    notes: str | None = None


class AccountHolderUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=255)
    notes: str | None = None
    is_active: bool | None = None


class AccountHolderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    notes: str | None
    is_active: bool
    ledger_type: str = "LEGACY"
    user_id: uuid.UUID | None = None
    created_at: datetime


TransactionType = Literal["income", "expense"]
PaymentMode = Literal["cash", "online"]
PaymentMethod = Literal["cash", "bank_transfer", "upi", "neft"]


class TransactionCreate(BaseModel):
    project_id: uuid.UUID | None = None
    account_holder_id: uuid.UUID
    transaction_type: TransactionType
    category: str = Field(min_length=2, max_length=120)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    transaction_date: date
    payment_mode: PaymentMode
    payment_method: PaymentMethod
    description: str | None = None
    reference: str | None = Field(default=None, max_length=120)

    @model_validator(mode="after")
    def validate_payment(self):
        if self.payment_mode == "cash" and self.payment_method != "cash":
            raise ValueError("Cash transactions must use the Cash payment method.")
        if self.payment_mode == "online" and self.payment_method not in {"bank_transfer", "upi", "neft"}:
            raise ValueError("Choose Bank Transfer, UPI or NEFT for online payments.")
        return self


class TransactionUpdate(BaseModel):
    project_id: uuid.UUID | None = None
    account_holder_id: uuid.UUID | None = None
    transaction_type: TransactionType | None = None
    category: str | None = Field(default=None, min_length=2, max_length=120)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    transaction_date: date | None = None
    payment_mode: PaymentMode | None = None
    payment_method: PaymentMethod | None = None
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
    payment_mode: str
    payment_method: str
    description: str | None
    reference: str | None
    created_at: datetime
