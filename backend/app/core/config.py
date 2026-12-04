"""Application settings, read from environment variables (never from source control)."""
from __future__ import annotations

import base64
import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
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
    gemini_model: str = "gemini-2.0-flash"

    @property
    def is_production(self) -> bool:
        return self.env == "production"

    @property
    def cookie_secure(self) -> bool:
        return self.is_production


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
    origins = tuple(
        o.strip()
        for o in os.environ.get("GALINI_ALLOWED_ORIGINS", "http://localhost:3000").split(",")
        if o.strip()
    )
    return Settings(
        env=env,
        database_url=os.environ.get("DATABASE_URL", "sqlite:///./galini_dev.db"),
        chat_key=_load_chat_key(env),
        demo_auth=demo_auth,
        allowed_origins=origins,
        idle_timeout_minutes=int(os.environ.get("GALINI_IDLE_TIMEOUT_MINUTES", "30")),
        absolute_session_hours=int(os.environ.get("GALINI_SESSION_HOURS", "12")),
        anthropic_api_key=os.environ.get("ANTHROPIC_API_KEY", "").strip() or None,
        gemini_api_key=os.environ.get("GEMINI_API_KEY", "").strip() or None,
        translate_model=os.environ.get("GALINI_TRANSLATE_MODEL", "claude-haiku-5-5").strip(),
        gemini_model=os.environ.get("GEMINI_MODEL", "gemini-2.0-flash").strip(),
    )
