from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Galini"
    environment: str = "development"
    secret_key: str = "change-me-in-production-use-a-long-random-value"
    database_url: str = f"sqlite:///{BACKEND_ROOT / 'data' / 'galini.db'}"
    evidence_encryption_key: str = ""
    cors_origins: str = "http://localhost:3000"
    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    session_idle_minutes: int = 20
    session_cookie_name: str = "galini_session"
    csrf_cookie_name: str = "galini_csrf"
    upload_dir: str = str(BACKEND_ROOT / "data" / "uploads")
    evidence_storage_backend: str = "local"
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_evidence_bucket: str = "evidence-private"
    max_upload_bytes: int = 15 * 1024 * 1024
    quick_exit_url: str = "https://www.wikipedia.org/"

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
