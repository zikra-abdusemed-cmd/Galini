from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utcnow


class SafetyPlanProgress(Base):
    """One row per item the user has marked. 'incomplete' means no row. Nothing else is stored:
    no notes, no free text, nothing that describes an incident."""

    __tablename__ = "safety_plan_progress"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    item_id: Mapped[str] = mapped_column(String(40), primary_key=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False)  # complete | not_applicable
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
