"""Database plumbing. The engine/session factory live on app.state so tests can build isolated apps."""
from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime, timezone

from fastapi import Request
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


class Base(DeclarativeBase):
    pass


def utcnow() -> datetime:
    """Naive UTC datetime (stored naive for SQLite/Postgres parity; always UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


def make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False}, future=True)
    return create_engine(url, pool_pre_ping=True, future=True)


def make_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def add_professional_verification(connection: Connection) -> None:
    inspector = inspect(connection)
    if not inspector.has_table("users"):
        return
    if "verified_professional_role" in {column["name"] for column in inspector.get_columns("users")}:
        return
    connection.execute(text("ALTER TABLE users ADD COLUMN verified_professional_role VARCHAR(16)"))
    # Older Supabase-linked rows can have email confirmation in the legacy flag.
    # Carry forward only the legacy professional roles with a local or demo identity.
    connection.execute(text("""
        UPDATE users SET verified_professional_role = role
        WHERE role IN ('lawyer', 'counselor', 'therapist') AND verified IS TRUE
          AND (is_demo IS TRUE OR password_hash IS NOT NULL OR email IS NULL)
    """))


def migrate_legacy_schema(engine: Engine) -> None:
    """Add columns introduced when the chat and vault auth models were unified.

    Fresh databases are created from metadata; this small additive migration keeps local
    demo databases and early deployments readable without destructive table changes.
    """
    inspector = inspect(engine)
    additions = {
        "users": {
            "email": "VARCHAR(320)", "password_hash": "VARCHAR(255)", "display_name": "VARCHAR(80)",
            "pin_hash": "VARCHAR(255)",
        },
        "auth_sessions": {
            "id": "VARCHAR(40)", "csrf_token": "VARCHAR(64)", "last_seen_at": "DATETIME", "expires_at": "DATETIME",
        },
        "consultation_requests": {"encrypted_message": "TEXT", "encrypted_contact_preference": "TEXT"},
        "chat_conversations": {"consultation_id": "VARCHAR(40)"},
        "telegram_account_links": {"language": "VARCHAR(2) NOT NULL DEFAULT 'en'"},
        "providers": {
            "phone_number": "VARCHAR(80)", "email": "VARCHAR(254)", "website": "VARCHAR(500)",
            "eligibility_information": "TEXT", "verification_source": "VARCHAR(500)",
            "last_verified": "VARCHAR(10)", "verification_status": "VARCHAR(40) NOT NULL DEFAULT 'PENDING_VERIFICATION'",
            "source_publication_date": "VARCHAR(10)", "verification_method": "VARCHAR(200) NOT NULL DEFAULT ''",
            "direct_verification_date": "VARCHAR(10)", "review_due": "VARCHAR(10)",
            "phone_verification_status": "VARCHAR(24) NOT NULL DEFAULT 'PENDING_VERIFICATION'",
            "email_verification_status": "VARCHAR(24) NOT NULL DEFAULT 'PENDING_VERIFICATION'",
        },
    }
    with engine.begin() as connection:
        for table, columns in additions.items():
            if not inspector.has_table(table):
                continue
            existing = {column["name"] for column in inspector.get_columns(table)}
            for name, sql_type in columns.items():
                if name not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}"))
        if inspector.has_table("chat_conversations"):
            connection.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_chat_conversations_consultation_id "
                "ON chat_conversations (consultation_id)"
            ))
        add_professional_verification(connection)


def SessionLocal() -> Session:
    """Compatibility factory for maintenance scripts; requests use app-scoped sessions."""
    from app.core.config import load_settings
    return make_session_factory(make_engine(load_settings().database_url))()


def get_db(request: Request) -> Iterator[Session]:
    db = request.app.state.session_factory()
    try:
        yield db
    finally:
        db.close()
