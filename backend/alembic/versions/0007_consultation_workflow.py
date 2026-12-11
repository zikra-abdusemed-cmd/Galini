"""Add in-app consultation workflow without changing legacy referral consent."""
from alembic import op

from app.modules.support.consultation_models import Consultation, ConsultationNote, ConsultationProfile

revision = "0007_consultation_workflow"
down_revision = "0006_professional_applications"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for model in (ConsultationProfile, Consultation, ConsultationNote):
        model.__table__.create(op.get_bind(), checkfirst=True)


def downgrade() -> None:
    raise RuntimeError("Downgrading would discard consultation and consent history. Restore a database backup.")
