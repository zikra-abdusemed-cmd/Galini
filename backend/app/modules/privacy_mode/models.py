"""Privacy Mode tables. Owns PIN verifiers and lock preferences only."""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utcnow


class PrivacySettings(Base):
    __tablename__ = "privacy_settings"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    pin_salt: Mapped[str | None] = mapped_column(String(64), nullable=True)  # hex; NEVER the PIN itself
    pin_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)  # hex scrypt output
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lockout_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    idle_lock_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)  # None = off
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
