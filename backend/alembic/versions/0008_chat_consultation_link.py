"""Link chat conversations to consultation workflow cases."""
import sqlalchemy as sa
from alembic import op

revision = "0008_chat_consultation_link"
down_revision = "0007_consultation_workflow"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "chat_conversations" in inspector.get_table_names():
        columns = {c["name"] for c in inspector.get_columns("chat_conversations")}
        if "consultation_id" not in columns:
            op.add_column("chat_conversations", sa.Column("consultation_id", sa.String(40), nullable=True))
            op.create_index("ix_chat_conversations_consultation_id", "chat_conversations", ["consultation_id"])


def downgrade() -> None:
    raise RuntimeError("Downgrading would orphan consultation-linked chat history. Restore a database backup.")
