import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

DocumentType = Literal["GST_INVOICE", "PERFORMANCE_INVOICE", "QUOTATION", "IGST_INVOICE", "PURCHASE_BILL"]
DocumentStatus = Literal["Draft", "Issued", "Paid", "Partially Paid", "Cancelled"]

class BillingLineItem(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    details: str | None = Field(default=None, max_length=1000)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)

class BillingDocumentCreate(BaseModel):
    document_type: DocumentType
    client_name: str = Field(min_length=2, max_length=180)
    client_email: str | None = None
    client_phone: str | None = None
    client_gstin: str | None = None
    client_address: str | None = None
    project_id: uuid.UUID | None = None
    issue_date: date
    due_date: date | None = None
    line_items: list[BillingLineItem] = Field(min_length=1, max_length=30)
    status: DocumentStatus = "Draft"
    notes: str | None = None

    @model_validator(mode="after")
    def dates_valid(self):
        if self.due_date and self.due_date < self.issue_date:
            raise ValueError("Due date cannot be before issue date.")
        return self

class BillingDocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    document_type: str
    document_number: str
    client_name: str
    client_email: str | None
    client_phone: str | None
    client_gstin: str | None
    client_address: str | None
    line_items: list[dict]
    project_id: uuid.UUID | None
    issue_date: date
    due_date: date | None
    subtotal: Decimal
    tax_rate: Decimal
    tax_amount: Decimal
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    total_amount: Decimal
    status: str
    notes: str | None
    created_at: datetime
