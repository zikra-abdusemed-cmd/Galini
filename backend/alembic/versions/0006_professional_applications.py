"""Add encrypted professional applications and the unique pending index."""
from alembic import op

from app.modules.professional_applications.models import ProfessionalApplication

revision = "0006_professional_applications"
down_revision = "0005_professional_verification"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The metadata-based baseline may have created this table on a fresh install.
    ProfessionalApplication.__table__.create(op.get_bind(), checkfirst=True)


def downgrade() -> None:
    raise RuntimeError("Downgrading would discard credential review history. Restore a database backup.")
