from typing import Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    ConfigDict,
    field_validator,
)


class InitialSetupRequest(BaseModel):

    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    setup_token: str = Field(min_length=32, max_length=512)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Please enter your full name.")

        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class RegistrationApplicationRequest(BaseModel):

    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)

    requested_role: Literal[
        "PROPRIETOR",
        "WORKER",
    ]

    reason: str | None = Field(default=None, max_length=1000)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Please enter your full name.")

        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("reason")
    @classmethod
    def clean_reason(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip()
        return value or None


class RegistrationApplicationResponse(BaseModel):

    request_id: UUID
    status: str
    message: str


class RegistrationReviewRequest(BaseModel):

    decision: Literal[
        "APPROVE",
        "REJECT",
    ]

    review_note: str | None = Field(default=None, max_length=1000)

    @field_validator("review_note")
    @classmethod
    def clean_review_note(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip()
        return value or None


class RegistrationRequestItem(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: EmailStr
    requested_role: str
    reason: str | None
    status: str
    email_verified: bool
    
class EmailVerificationRequest(BaseModel):
    token: str = Field(min_length=20, max_length=200)


class ResendVerificationRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()



class ChangeInitialEmailRequest(BaseModel):
    current_email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    new_email: EmailStr

    @field_validator("current_email", "new_email")
    @classmethod
    def normalize_emails(cls, value: EmailStr) -> str:
        return str(value).strip().lower()
