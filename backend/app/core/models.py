import uuid
from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.auth import AuthSession, User
from app.core.database import Base, utcnow


def uuid_str() -> str:
    return str(uuid.uuid4())



class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    event_type: Mapped[str] = mapped_column(String(80), index=True)
    resource_type: Mapped[str | None] = mapped_column(String(40), nullable=True)
    resource_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    previous_hash: Mapped[str] = mapped_column(String(64))
    entry_hash: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    details: Mapped[str] = mapped_column(Text, default="")


class AssistantSession(Base):
    __tablename__ = "assistant_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(120), default="Guidance session")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    messages: Mapped[list["AssistantMessage"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class AssistantMessage(Base):
    __tablename__ = "assistant_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    session_id: Mapped[str] = mapped_column(ForeignKey("assistant_sessions.id"), index=True)
    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(Text)
    sources: Mapped[str] = mapped_column(Text, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    session: Mapped[AssistantSession] = relationship(back_populates="messages")


class EvidenceRecord(Base):
    __tablename__ = "evidence_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(160))
    notes: Mapped[str] = mapped_column(Text, default="")
    user_provided_date: Mapped[str | None] = mapped_column(String(40), nullable=True)
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    stored_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    mime_type: Mapped[str | None] = mapped_column(String(120), nullable=True)
    byte_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    hash_algorithm: Mapped[str] = mapped_column(String(20), default="SHA-256")
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    encrypted_metadata: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Provider(Base):
    __tablename__ = "providers"
    __table_args__ = (CheckConstraint(
        "verification_status IN ('SOURCE_CHECKED','DIRECTLY_VERIFIED','PENDING_VERIFICATION','INACTIVE')",
        name="ck_providers_verification_status",
    ),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    name: Mapped[str] = mapped_column(String(160))
    service_type: Mapped[str] = mapped_column(String(40), index=True)
    description: Mapped[str] = mapped_column(Text)
    service_area: Mapped[str] = mapped_column(String(160))
    languages: Mapped[str] = mapped_column(String(160))
    contact_method: Mapped[str] = mapped_column(String(160))
    availability: Mapped[str] = mapped_column(String(160))
    accessibility: Mapped[str] = mapped_column(String(160), default="")
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    demonstration: Mapped[bool] = mapped_column(Boolean, default=False)
    phone_number: Mapped[str | None] = mapped_column(String(80), nullable=True)
    email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    website: Mapped[str | None] = mapped_column(String(500), nullable=True)
    eligibility_information: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_source: Mapped[str | None] = mapped_column(String(500), nullable=True)
    last_verified: Mapped[str | None] = mapped_column(String(10), nullable=True)
    verification_status: Mapped[str] = mapped_column(String(40), default="PENDING_VERIFICATION", nullable=False)
    source_publication_date: Mapped[str | None] = mapped_column(String(10), nullable=True)
    verification_method: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    direct_verification_date: Mapped[str | None] = mapped_column(String(10), nullable=True)
    review_due: Mapped[str | None] = mapped_column(String(10), nullable=True)
    phone_verification_status: Mapped[str] = mapped_column(String(24), default="PENDING_VERIFICATION", nullable=False)
    email_verification_status: Mapped[str] = mapped_column(String(24), default="PENDING_VERIFICATION", nullable=False)


class ConsultationRequest(Base):
    __tablename__ = "consultation_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    provider_id: Mapped[str] = mapped_column(ForeignKey("providers.id"))
    contact_preference: Mapped[str] = mapped_column(String(80))
    message: Mapped[str] = mapped_column(Text)
    encrypted_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    encrypted_contact_preference: Mapped[str | None] = mapped_column(Text, nullable=True)
    share_incident_summary: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

