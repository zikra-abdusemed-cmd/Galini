"""Store professional verification separately from account email confirmation."""
from alembic import op

from app.core.database import add_professional_verification

revision = "0005_professional_verification"
down_revision = "0004_remove_email_verification"
branch_labels = None
depends_on = None


def upgrade() -> None:
    add_professional_verification(op.get_bind())


def downgrade() -> None:
    raise RuntimeError("Downgrading would discard professional verification. Restore a database backup.")
