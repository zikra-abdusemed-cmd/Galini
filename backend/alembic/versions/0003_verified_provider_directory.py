"""Replace demo provider listings with reviewed, source-backed records."""
from alembic import op
import sqlalchemy as sa

revision = "0003_verified_provider_directory"
down_revision = "0002_security_support"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = {c["name"] for c in inspector.get_columns("providers")}
    additions = (
        ("source_publication_date", sa.String(10)),
        ("verification_method", sa.String(200), ""),
        ("direct_verification_date", sa.String(10)),
        ("review_due", sa.String(10)),
        ("phone_verification_status", sa.String(24), "PENDING_VERIFICATION"),
        ("email_verification_status", sa.String(24), "PENDING_VERIFICATION"),
    )
    for item in additions:
        name, kind, *default = item
        kwargs = {"nullable": False, "server_default": default[0]} if default else {"nullable": True}
        if name not in existing:
            op.add_column("providers", sa.Column(name, kind, **kwargs))
    if "verified" in existing:
        bind.execute(sa.text("""
            UPDATE providers SET verification_status = CASE
              WHEN lower(verification_status) IN ('official_published_source','source_checked') THEN 'SOURCE_CHECKED'
              WHEN lower(verification_status) = 'directly_verified' THEN 'DIRECTLY_VERIFIED'
              WHEN lower(verification_status) = 'inactive' THEN 'INACTIVE'
              ELSE 'PENDING_VERIFICATION' END
        """))
    # Remove demo entries with no preserved consultation history. Keep only the retired
    # reference row for any old requests so encrypted user records and foreign keys survive.
    demo_clause = "(demonstration IS TRUE OR id LIKE 'provider_demo_%' OR lower(name) LIKE 'demo%' OR lower(coalesce(email,'')) LIKE '%.invalid')"
    bind.execute(sa.text(f"""UPDATE providers SET name='Retired demonstration listing', description='Inactive legacy demo listing. Not a real organization or available service.', service_area='Not applicable', languages='Not confirmed', contact_method='', availability='Not applicable', phone_number=NULL, email=NULL, website=NULL, verified=false, verification_status='INACTIVE' WHERE {demo_clause} AND EXISTS (SELECT 1 FROM consultation_requests cr WHERE cr.provider_id=providers.id)"""))
    bind.execute(sa.text(f"""DELETE FROM providers WHERE {demo_clause} AND NOT EXISTS (SELECT 1 FROM consultation_requests cr WHERE cr.provider_id=providers.id)"""))


def downgrade() -> None:
    raise RuntimeError("Provider verification changes are not safely reversible; restore a secured database backup.")
