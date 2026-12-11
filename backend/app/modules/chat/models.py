"""Chat module tables. Owns conversations and messages only; references the shared `users` table by FK."""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, LargeBinary, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utcnow


class Conversation(Base):
    __tablename__ = "chat_conversations"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    survivor_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    professional_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    # Optional link to the consultation workflow case this conversation belongs to.
    consultation_id: Mapped[str | None] = mapped_column(String(40), index=True, nullable=True)
    # pending -> active -> ended | blocked | declined
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")
    consent_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)  # survivor's informed consent
    disappearing_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Message(Base):
    __tablename__ = "chat_messages"
    __table_args__ = (UniqueConstraint("conversation_id", "sender_id", "client_msg_id", name="uq_chat_idempotency"),)

    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)  # internal ordering only
    id: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)  # opaque public id
    conversation_id: Mapped[str] = mapped_column(ForeignKey("chat_conversations.id"), index=True, nullable=False)
    sender_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    client_msg_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ciphertext: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)  # nonce || AES-GCM(body)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class TranslationConsent(Base):
    """A user's informed opt-in to send selected message text to an AI provider for translation.
    Stores only who and when. No text, ever."""

    __tablename__ = "chat_translation_consent"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    consented_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
