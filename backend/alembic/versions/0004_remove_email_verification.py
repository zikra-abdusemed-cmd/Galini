"""Remove the email-verification token store; SMTP remains for password resets."""
from alembic import op
import sqlalchemy as sa

revision = "0004_remove_email_verification"
down_revision = "0003_verified_provider_directory"
branch_labels = None
depends_on = None


def upgrade() -> None:
    if sa.inspect(op.get_bind()).has_table("email_verification_tokens"):
        op.drop_table("email_verification_tokens")


def downgrade() -> None:
    raise RuntimeError("Email verification removal is not safely reversible; deploy the prior application version to restore the feature.")
