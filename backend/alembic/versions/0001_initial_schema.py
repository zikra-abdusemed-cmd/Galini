"""Create the initial Galini schema from the unified SQLAlchemy metadata."""
from alembic import op

from app.core.database import Base
from app.core import models as _core_models  # noqa: F401
from app.modules.chat import models as _chat_models  # noqa: F401
from app.modules.privacy_mode import models as _privacy_models  # noqa: F401
from app.modules.safety_plan import models as _plan_models  # noqa: F401

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The first release already shipped create_all-based deployments. This migration
    # captures that schema as the baseline; subsequent changes must use revisions.
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    raise RuntimeError("The initial Galini schema is not safely reversible; restore a database backup instead.")
