"""Add email verification tokens and encrypted consultation payloads."""
from alembic import op
import sqlalchemy as sa

revision = "0002_security_support"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("email_verification_tokens"):
        op.create_table(
            "email_verification_tokens",
            sa.Column("token_hash", sa.String(64), primary_key=True),
            sa.Column("user_id", sa.String(40), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_email_verification_tokens_user_id", "email_verification_tokens", ["user_id"])
    existing = {c["name"] for c in inspector.get_columns("consultation_requests")}
    if "encrypted_message" not in existing:
        op.add_column("consultation_requests", sa.Column("encrypted_message", sa.Text(), nullable=True))
    if "encrypted_contact_preference" not in existing:
        op.add_column("consultation_requests", sa.Column("encrypted_contact_preference", sa.Text(), nullable=True))
    for name, kind in (("phone_number", sa.String(80)), ("email", sa.String(254)), ("website", sa.String(500)),
                       ("eligibility_information", sa.Text()), ("verification_source", sa.String(500)),
                       ("last_verified", sa.String(10))):
        if name not in {c["name"] for c in inspector.get_columns("providers")}:
            op.add_column("providers", sa.Column(name, kind, nullable=True))
    if "verification_status" not in {c["name"] for c in inspector.get_columns("providers")}:
        op.add_column("providers", sa.Column("verification_status", sa.String(40), nullable=False, server_default="unverified"))


def downgrade() -> None:
    raise RuntimeError("Security data migration is not safely reversible; restore a secured database backup.")
