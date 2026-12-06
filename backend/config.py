from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://outreachiq:change-me@localhost:5432/outreachiq"
    app_api_token: SecretStr
    hunter_api_key: SecretStr | None = None
    clay_api_key: SecretStr | None = None
    clay_routine_id: str | None = None
    clay_webhook_id: str | None = None
    clay_webhook_signing_secret: SecretStr | None = None
    mock_mode: bool = False
    frontend_origin: str = "http://localhost:3000"
    hunter_request_interval_seconds: float = 1.25
    clay_request_interval_seconds: float = 0.25

    model_config = SettingsConfigDict(
        env_file=(str(PROJECT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("app_api_token")
    @classmethod
    def require_strong_api_token(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < 32:
            raise ValueError("APP_API_TOKEN must contain at least 32 characters")
        return value

    @field_validator("hunter_api_key", "clay_api_key", "clay_webhook_signing_secret", mode="before")
    @classmethod
    def empty_secrets_are_unset(cls, value):
        return None if isinstance(value, str) and not value.strip() else value


@lru_cache
def get_settings() -> Settings:
    return Settings()
