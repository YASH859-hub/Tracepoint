from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    log_level: str = "INFO"

    database_url: str = (
        "postgresql+asyncpg://tracepoint:tracepoint_dev_pw@localhost:5432/tracepoint"
    )
    database_sync_url: str = (
        "postgresql+psycopg://tracepoint:tracepoint_dev_pw@localhost:5432/tracepoint"
    )

    redis_url: str = "redis://localhost:6379/0"
    redis_stream_key: str = "tracepoint:events"
    redis_alert_channel: str = "tracepoint:live"

    jwt_secret_key: str = "dev-only-change-me-tracepoint-local-32bytes-min"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 480

    default_analyst_password: str = "Tracepoint!Dev2026"
    default_admin_password: str = "Tracepoint!Admin2026"

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    seed_json_path: str = str(BACKEND_DIR / "data" / "seed_42073.json")

    correlation_window_seconds: int = 7200
    max_ingest_batch_size: int = 100
    max_raw_log_bytes: int = 16384
    rate_limit_max_requests: int = 120
    rate_limit_window_seconds: int = 60

    ml_model_path: str = str(BACKEND_DIR / "models" / "iforest_v1.joblib")
    ml_model_version: str = "iforest-v1"
    use_live_ml_score: bool = False

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
