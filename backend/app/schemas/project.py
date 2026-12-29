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
    location: str | None = Field(default=None, max_length=3000)
    client_name: str | None = Field(default=None, max_length=180)
    client_phone: str | None = Field(default=None, max_length=30)
    client_email: str | None = Field(default=None, max_length=255)
    client_address: str | None = Field(default=None, max_length=3000)
    budget: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    start_date: date | None = None
    deadline: date | None = None
    status: ProjectStatus = "Planning"
    progress: int = Field(default=0, ge=0, le=100)
    description: str | None = Field(default=None, max_length=10000)
    manager_ids: list[uuid.UUID] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.deadline and self.deadline < self.start_date:
            raise ValueError("Deadline cannot be before the start date.")
        return self


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    project_type: ProjectType | None = None
    location: str | None = Field(default=None, max_length=3000)
    client_name: str | None = Field(default=None, max_length=180)
    client_phone: str | None = Field(default=None, max_length=30)
    client_email: str | None = Field(default=None, max_length=255)
    client_address: str | None = Field(default=None, max_length=3000)
    budget: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    start_date: date | None = None
    deadline: date | None = None
    status: ProjectStatus | None = None
    progress: int | None = Field(default=None, ge=0, le=100)
    description: str | None = Field(default=None, max_length=10000)
    manager_ids: list[uuid.UUID] | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.deadline and self.deadline < self.start_date:
            raise ValueError("Deadline cannot be before the start date.")
        return self


class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    project_type: str
    location: str | None
    client_name: str | None
    client_phone: str | None
    client_email: str | None
    client_address: str | None
    budget: Decimal
    start_date: date | None
    deadline: date | None
    status: str
    progress: int
    description: str | None
    created_at: datetime
    updated_at: datetime
    total_received: Decimal = Decimal('0.00')
    total_expenditure: Decimal = Decimal('0.00')
    pending_from_client: Decimal = Decimal('0.00')
    project_cash_balance: Decimal = Decimal('0.00')
    manager_ids: list[uuid.UUID] = Field(default_factory=list)
