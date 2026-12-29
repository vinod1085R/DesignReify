import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

ProjectType = Literal["Apartment", "Villa", "Independent House", "Plot", "Office", "Commercial"]
ProjectStatus = Literal["Planning", "Quoted", "In Progress", "On Hold", "Completed", "Cancelled"]


class ProjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    project_type: ProjectType
    client_name: str | None = Field(default=None, max_length=180)
    client_phone: str | None = Field(default=None, max_length=30)
    client_address: str | None = Field(default=None, max_length=3000)
    budget: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    status: ProjectStatus = "Planning"
    proprietor_ids: list[uuid.UUID] = Field(min_length=1)

    @model_validator(mode="after")
    def unique_proprietors(self):
        if len(set(self.proprietor_ids)) != len(self.proprietor_ids):
            raise ValueError("A proprietor can only be selected once.")
        return self


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    project_type: ProjectType | None = None
    client_name: str | None = Field(default=None, max_length=180)
    client_phone: str | None = Field(default=None, max_length=30)
    client_address: str | None = Field(default=None, max_length=3000)
    budget: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    status: ProjectStatus | None = None
    proprietor_ids: list[uuid.UUID] | None = None

    @model_validator(mode="after")
    def unique_proprietors(self):
        if self.proprietor_ids is not None and len(set(self.proprietor_ids)) != len(self.proprietor_ids):
            raise ValueError("A proprietor can only be selected once.")
        return self


class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    project_type: str
    location: str | None = None
    client_name: str | None
    client_phone: str | None
    client_email: str | None = None
    client_address: str | None
    budget: Decimal
    start_date: date | None = None
    deadline: date | None = None
    status: str
    progress: int = 0
    description: str | None = None
    created_at: datetime
    updated_at: datetime
    proprietor_ids: list[uuid.UUID] = []
    proprietors: list[dict] = []
    total_received: Decimal = Decimal("0.00")
    total_expenditure: Decimal = Decimal("0.00")
    pending_from_client: Decimal = Decimal("0.00")
    project_cash_balance: Decimal = Decimal("0.00")
    proprietor_financials: list[dict] = []
