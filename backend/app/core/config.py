from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    # Application
    APP_NAME: str = "DesignReify API"
    APP_ENV: str = "development"

    DATABASE_URL: str = ""

    # JWT Authentication
    JWT_SECRET_KEY: str = Field(min_length=32)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Initial website setup
    INITIAL_SETUP_TOKEN: str | None = None

    # Email configuration (Resend API is preferred in production)
    RESEND_API_KEY: str | None = None
    RESEND_FROM_EMAIL: str = "DesignReify <onboarding@resend.dev>"

    # Free Google Apps Script email relay (recommended when no domain is available)
    GOOGLE_APPS_SCRIPT_URL: str | None = None
    GOOGLE_APPS_SCRIPT_SECRET: str | None = None

    # SMTP fallback for environments that permit outbound SMTP
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: str | None = None
    SMTP_PASSWORD: str | None = None

    SMTP_FROM_EMAIL: str | None = None
    SMTP_USE_TLS: bool = True
    SMTP_TIMEOUT: int = 15

    # Frontend URL used in verification links
    FRONTEND_URL: str = "http://localhost:5173"

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def validate_jwt_secret(cls, value: str) -> str:

        if value == "CHANGE_THIS_TO_A_LONG_RANDOM_SECRET":
            raise ValueError("The default JWT secret is not permitted.")

        if len(value) < 32:
            raise ValueError("JWT secret must contain at least 32 characters.")

        return value

    @field_validator("INITIAL_SETUP_TOKEN")
    @classmethod
    def validate_setup_token(cls, value: str | None) -> str | None:

        if value is not None and len(value) < 32:
            raise ValueError(
                "Initial setup token must contain at least 32 characters."
            )

        return value

    @field_validator("SMTP_PORT")
    @classmethod
    def validate_smtp_port(cls, value: int) -> int:

        if not 1 <= value <= 65535:
            raise ValueError("Invalid SMTP port.")

        return value

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()