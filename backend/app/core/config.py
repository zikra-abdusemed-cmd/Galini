"""Application settings, read from environment variables (never from source control)."""
from __future__ import annotations

import base64
import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path


@dataclass
class Settings:
    env: str
    database_url: str
    chat_key: bytes  # 32 bytes, AES-256-GCM key for chat message bodies
    demo_auth: bool
    allowed_origins: tuple[str, ...]
    idle_timeout_minutes: int
    absolute_session_hours: int
    anthropic_api_key: str | None = None  # optional Anthropic fallback for AI translation
    gemini_api_key: str | None = None  # optional: enables Gemini translation in chat
    translate_model: str = "claude-haiku-5-5"
    gemini_model: str = "gemini-3.1-flash-lite"
    evidence_encryption_key: str = ""
    evidence_storage_backend: str = "local"
    environment: str | None = None
    upload_dir: str = "./.galini_uploads"
    max_upload_bytes: int = 15 * 1024 * 1024
    supabase_url: str = ""
    supabase_auth_url: str = ""
    supabase_anon_key: str = ""
    supabase_auth_enabled: bool = False
    supabase_service_role_key: str = ""
    supabase_evidence_bucket: str = "evidence-private"
    telegram_bot_token: str = ""
    telegram_webhook_secret: str = ""
    telegram_bot_username: str = ""
    telegram_media_ttl_seconds: int = 300  # files are removed from the Telegram chat after this

    # Google Cloud Translation API (Neural Machine Translation)
    google_cloud_project_id: str = ""
    google_cloud_translation_location: str = "global"
    google_cloud_translation_enabled: bool = False
    google_application_credentials: str = ""  # path to service-account JSON, or empty for ADC

    @property
    def is_production(self) -> bool:
        return self.env == "production"

    cookie_secure: bool = False


    @property
    def session_idle_minutes(self) -> int:
        return self.idle_timeout_minutes

    @property
    def session_cookie_name(self) -> str:
        return "galini_session"

    @property
    def csrf_cookie_name(self) -> str:
        return "galini_csrf"

    @property
    def cookie_samesite(self) -> str:
        return "lax"


def _decode_key(raw: str) -> bytes:
    key = base64.urlsafe_b64decode(raw.strip() + "=" * (-len(raw.strip()) % 4))
    if len(key) != 32:
        raise ValueError("GALINI_CHAT_KEY must decode to exactly 32 bytes.")
    return key


def _load_chat_key(env: str) -> bytes:
    raw = os.environ.get("GALINI_CHAT_KEY", "").strip()
    if raw:
        return _decode_key(raw)
    if env == "production":
        raise RuntimeError("GALINI_CHAT_KEY is required in production.")
    # Dev only: persist a throwaway key outside the DB so restarts can still read dev data.
    key_dir = Path(os.environ.get("GALINI_DEV_KEY_DIR", ".dev_keys"))
    key_file = key_dir / "chat.key"
    if key_file.exists():
        return _decode_key(key_file.read_text())
    key_dir.mkdir(parents=True, exist_ok=True)
    key = os.urandom(32)
    key_file.write_text(base64.urlsafe_b64encode(key).decode())
    try:
        key_file.chmod(0o600)
    except OSError:
        pass
    return key


def load_settings() -> Settings:
    env = os.environ.get("GALINI_ENV", "dev").strip().lower()
    demo_auth = os.environ.get("GALINI_DEMO_AUTH", "1" if env != "production" else "0") == "1"
    if env == "production" and demo_auth:
        raise RuntimeError("GALINI_DEMO_AUTH must be disabled in production.")
    supabase_auth_enabled = os.environ.get("SUPABASE_AUTH_ENABLED", "0").strip() == "1"
    supabase_url = os.environ.get("SUPABASE_URL", "").strip()
    supabase_auth_url = os.environ.get("SUPABASE_AUTH_URL", "").strip() or supabase_url
    supabase_anon_key = os.environ.get("SUPABASE_ANON_KEY", "").strip()
    if supabase_auth_enabled and (not supabase_auth_url or not supabase_anon_key):
        raise RuntimeError("SUPABASE_AUTH_URL (or SUPABASE_URL) and SUPABASE_ANON_KEY are required when SUPABASE_AUTH_ENABLED=1.")
    origins = tuple(
        o.strip()
        for o in os.environ.get("GALINI_ALLOWED_ORIGINS", "http://localhost:3000").split(",")
        if o.strip()
    )
    database_url = os.environ.get("DATABASE_URL", "sqlite:///./galini_dev.db").strip()
    if database_url.startswith("postgres://"):
        database_url = "postgresql+psycopg://" + database_url.removeprefix("postgres://")
    elif database_url.startswith("postgresql://"):
        database_url = "postgresql+psycopg://" + database_url.removeprefix("postgresql://")
    return Settings(
        env=env,
        database_url=database_url,
        chat_key=_load_chat_key(env),
        demo_auth=demo_auth,
        allowed_origins=origins,
        idle_timeout_minutes=int(os.environ.get("GALINI_IDLE_TIMEOUT_MINUTES", "30")),
        absolute_session_hours=int(os.environ.get("GALINI_SESSION_HOURS", "12")),
        anthropic_api_key=os.environ.get("ANTHROPIC_API_KEY", "").strip() or None,
        gemini_api_key=os.environ.get("GEMINI_API_KEY", "").strip() or None,
        translate_model=os.environ.get("GALINI_TRANSLATE_MODEL", "claude-haiku-5-5").strip(),
        gemini_model=os.environ.get("GEMINI_MODEL", "gemini-3.1-flash-lite").strip(),
        evidence_encryption_key=os.environ.get("EVIDENCE_ENCRYPTION_KEY", "").strip(),
        environment=env,
        cookie_secure=env == "production",
        evidence_storage_backend=os.environ.get("EVIDENCE_STORAGE_BACKEND", "local").strip().lower(),
        upload_dir=os.environ.get("GALINI_UPLOAD_DIR", ".galini_uploads").strip(),
        max_upload_bytes=int(os.environ.get("GALINI_MAX_UPLOAD_BYTES", str(15 * 1024 * 1024))),
        supabase_url=supabase_url,
        supabase_auth_url=supabase_auth_url,
        supabase_anon_key=supabase_anon_key,
        supabase_auth_enabled=supabase_auth_enabled,
        supabase_service_role_key=os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
        supabase_evidence_bucket=os.environ.get("SUPABASE_EVIDENCE_BUCKET", "evidence-private").strip(),
        telegram_bot_token=os.environ.get("TELEGRAM_BOT_TOKEN", "").strip(),
        telegram_webhook_secret=os.environ.get("TELEGRAM_WEBHOOK_SECRET", "").strip(),
        telegram_bot_username=os.environ.get("TELEGRAM_BOT_USERNAME", "").strip().lstrip("@"),
        # Telegram cannot delete messages older than 48 hours, so cap the delay below that.
        telegram_media_ttl_seconds=min(max(int(os.environ.get("TELEGRAM_MEDIA_TTL_SECONDS", "300") or 300), 10), 47 * 3600),
        google_cloud_project_id=os.environ.get("GOOGLE_CLOUD_PROJECT_ID", "").strip(),
        google_cloud_translation_location=os.environ.get("GOOGLE_CLOUD_TRANSLATION_LOCATION", "global").strip() or "global",
        google_cloud_translation_enabled=os.environ.get("GOOGLE_CLOUD_TRANSLATION_ENABLED", "0").strip() == "1",
        google_application_credentials=os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip(),
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Compatibility accessor for maintenance/evidence modules."""
    return load_settings()
