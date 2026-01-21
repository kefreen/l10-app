from functools import lru_cache
from typing import Any, List, Optional

from pydantic import PostgresDsn, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Application
    APP_NAME: str = "L10 Meeting App"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # Security
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    ALGORITHM: str = "HS256"

    # Database
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "l10user"
    POSTGRES_PASSWORD: str = "l10password"
    POSTGRES_DB: str = "l10db"
    DATABASE_URL: Optional[str] = None

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def assemble_db_url(cls, v: Optional[str], info: Any) -> str:
        if v:
            return v
        values = info.data
        # Default to SQLite for easy testing
        if not values.get("POSTGRES_HOST"):
            return "sqlite+aiosqlite:///./l10.db"
        return str(
            PostgresDsn.build(
                scheme="postgresql+asyncpg",
                username=values.get("POSTGRES_USER"),
                password=values.get("POSTGRES_PASSWORD"),
                host=values.get("POSTGRES_HOST"),
                port=values.get("POSTGRES_PORT"),
                path=values.get("POSTGRES_DB"),
            )
        )

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_URL: Optional[str] = None

    @field_validator("REDIS_URL", mode="before")
    @classmethod
    def assemble_redis_url(cls, v: Optional[str], info: Any) -> str:
        if v:
            return v
        values = info.data
        return f"redis://{values.get('REDIS_HOST')}:{values.get('REDIS_PORT')}/0"

    # AI Services
    OPENAI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    GOOGLE_API_KEY: Optional[str] = None  # For Gemini
    DEFAULT_AI_PROVIDER: str = "gemini"  # Options: "anthropic", "openai", "gemini"

    # CORS
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # L10 Meeting Settings
    L10_DEFAULT_DURATION_MINUTES: int = 90
    L10_SEGUE_DURATION_MINUTES: int = 5
    L10_SCORECARD_DURATION_MINUTES: int = 5
    L10_ROCK_REVIEW_DURATION_MINUTES: int = 5
    L10_HEADLINES_DURATION_MINUTES: int = 5
    L10_TODO_DURATION_MINUTES: int = 5
    L10_IDS_DURATION_MINUTES: int = 60
    L10_CONCLUDE_DURATION_MINUTES: int = 5


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
