"""Provision the initial administrator account. Backend-only; run after migrations.

Usage:
    GALINI_ADMIN_EMAIL=admin@example.org GALINI_ADMIN_PASSWORD='<long random password>' \\
        python -m app.provision_admin

Optional: GALINI_ADMIN_ALIAS (display alias, default "Galini Admin").

Safety properties:
- reads credentials only from environment variables; never logs the password;
- refuses to touch an existing account: an existing admin is reported and left
  unchanged, a non-admin account with the same email is a conflict;
- safe to rerun; never resets passwords and never promotes other accounts.
"""
from __future__ import annotations

import os
import sys

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import User
from app.core.config import load_settings
from app.core.database import make_engine, make_session_factory
from app.core.security import hash_password
from app.shared import audit


def provision_admin(db: Session, *, email: str, password: str, alias: str = "Galini Admin") -> str:
    """Create the admin account if absent. Returns 'created' or 'exists'."""
    email = email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        if existing.role == "admin" and not existing.is_demo:
            return "exists"
        raise RuntimeError(
            "The email is already registered to a non-admin account. "
            "Choose a different GALINI_ADMIN_EMAIL; accounts are never promoted or overwritten."
        )
    other_admins = db.scalar(
        select(func.count()).select_from(User).where(User.role == "admin", User.is_demo.is_(False))
    ) or 0
    user = User(
        email=email,
        password_hash=hash_password(password),
        role="admin",
        verified=True,
        is_demo=False,
        alias=alias.strip() or "Galini Admin",
        display_name=alias.strip() or None,
    )
    db.add(user)
    db.flush()
    audit.record(db, user.id, "admin.provisioned", user.id, {"admin_accounts": other_admins + 1})
    db.commit()
    return "created"


def main() -> int:
    email = os.environ.get("GALINI_ADMIN_EMAIL", "").strip()
    password = os.environ.get("GALINI_ADMIN_PASSWORD", "")
    alias = os.environ.get("GALINI_ADMIN_ALIAS", "").strip()
    if not email or "@" not in email:
        print("GALINI_ADMIN_EMAIL is required and must be a valid email address.", file=sys.stderr)
        return 2
    if len(password) < 10 or len(password) > 128:
        print("GALINI_ADMIN_PASSWORD must be 10-128 characters.", file=sys.stderr)
        return 2

    settings = load_settings()
    engine = make_engine(settings.database_url)
    session_factory = make_session_factory(engine)
    try:
        with session_factory() as db:
            outcome = provision_admin(db, email=email, password=password, alias=alias or "Galini Admin")
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    finally:
        engine.dispose()

    if outcome == "created":
        print(f"Admin account created for {email}. Sign in at /login; no email verification is required for admin accounts.")
    else:
        print(f"Admin account for {email} already exists; no changes were made.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
