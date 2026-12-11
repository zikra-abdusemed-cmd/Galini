from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Consultation(Base):
    """In-app workflow. Legacy provider requests have their own consent and stay separate."""

    __tablename__ = "consultations"
    __table_args__ = (
        CheckConstraint("category IN ('lawyer', 'psychologist', 'counselor')", name="ck_consultation_category"),
        CheckConstraint(
            "status IN ('submitted', 'assigned', 'accepted', 'declined', 'in_progress', "
            "'completed', 'cancelled', 'reassignment_required')", name="ck_consultation_status",
        ),
        Index("ix_consultations_owner_created", "survivor_id", "created_at", "id"),
        Index("ix_consultations_professional_created", "professional_id", "created_at", "id"),
    )

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    survivor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    professional_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    assignment_generation: Mapped[int] = mapped_column(default=0)
    category: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(24), index=True)
    version: Mapped[int] = mapped_column(default=1)
    description: Mapped[str] = mapped_column(Text)
    contact: Mapped[str | None] = mapped_column(Text)
    consent_granted: Mapped[bool]
    share_description: Mapped[bool]
    share_contact: Mapped[bool]
    share_identity: Mapped[bool]
    consent_updated_at: Mapped[datetime] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime)
    updated_at: Mapped[datetime] = mapped_column(DateTime)


class ConsultationProfile(Base):
    __tablename__ = "consultation_profiles"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    active: Mapped[bool]


class ConsultationNote(Base):
    __tablename__ = "consultation_notes"
    __table_args__ = (
        Index("ix_consultation_notes_assignment", "consultation_id", "author_id", "assignment_generation", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    consultation_id: Mapped[str] = mapped_column(ForeignKey("consultations.id"))
    author_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    assignment_generation: Mapped[int]
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime)
