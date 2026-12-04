from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class PermissionRequestCreate(BaseModel):
    permission_key: str = Field(min_length=3, max_length=100)
    reason: str = Field(min_length=10, max_length=1000)

    @field_validator("permission_key", "reason")
    @classmethod
    def strip_values(cls, value: str) -> str:
        return value.strip()


class PermissionRequestReview(BaseModel):
    decision: Literal["APPROVE", "REJECT"]
    review_note: str | None = Field(default=None, max_length=1000)

    @field_validator("review_note")
    @classmethod
    def clean_review_note(cls, value: str | None) -> str | None:
        return value.strip() if value else None


class PermissionRequestResponse(BaseModel):
    id: UUID
    user_id: UUID
    full_name: str
    email: str
    permission_key: str
    permission_label: str
    reason: str
    status: str
    reviewed_by: UUID | None
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
    