from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    APP_NAME: str = "DesignReify API"
    APP_ENV: str = "development"

    DATABASE_URL: str = ""

    # No insecure default: this must come from the backend environment.
    JWT_SECRET_KEY: str = Field(min_length=32)

    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Used only for the initial website setup.
    # Never expose this value to the frontend.
    INITIAL_SETUP_TOKEN: str | None = None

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
            raise ValueError("Initial setup token must contain at least 32 characters.")

        return value

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()