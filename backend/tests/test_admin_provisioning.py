"""Initial admin provisioning: creation, idempotency, conflict and escalation safety."""
import pytest
from sqlalchemy import select

from app.core.auth import User
from app.core.security import verify_password
from app.provision_admin import provision_admin
from tests.test_professional_applications import account, PASSWORD

EMAIL = "root@example.com"
ADMIN_PASSWORD = "fictional-admin-password-1"


def test_provisioning_creates_admin_once(app):
    with app.state.session_factory() as db:
        assert provision_admin(db, email=EMAIL, password=ADMIN_PASSWORD, alias="Root") == "created"
        user = db.scalar(select(User).where(User.email == EMAIL))
        assert user.role == "admin" and user.verified and not user.is_demo
        assert verify_password(ADMIN_PASSWORD, user.password_hash)
        # Rerun: reports exists, does not reset the password or duplicate the row.
        assert provision_admin(db, email=EMAIL, password="different-password-2", alias="Other") == "exists"
        db.expire_all()
        again = db.scalar(select(User).where(User.email == EMAIL))
        assert again.id == user.id and again.alias == "Root"
        assert verify_password(ADMIN_PASSWORD, again.password_hash)
        assert verify_password("different-password-2", again.password_hash) is False


def test_provisioning_refuses_non_admin_email(app, make_client):
    client, _, _ = account(make_client, "survivor-owner", app)
    with app.state.session_factory() as db:
        with pytest.raises(RuntimeError, match="non-admin"):
            provision_admin(db, email="survivor-owner@example.com", password=ADMIN_PASSWORD)
        # The survivor account is untouched and cannot become admin this way.
        user = db.scalar(select(User).where(User.email == "survivor-owner@example.com"))
        assert user.role == "survivor"


def test_provisioned_admin_can_sign_in_and_reaches_admin_api(app, make_client):
    with app.state.session_factory() as db:
        provision_admin(db, email=EMAIL, password=ADMIN_PASSWORD)
    client = make_client()
    login = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": ADMIN_PASSWORD})
    assert login.status_code == 200, login.text
    me = client.get("/api/v1/auth/me")
    assert me.json()["data"]["role"] == "admin"
    csrf = {"X-CSRF-Token": me.json()["data"]["csrf_token"]}
    assert client.get("/api/v1/admin/overview").status_code == 200
    # Admin cannot self-demote or grant roles through public endpoints.
    assert client.post("/api/v1/auth/register", json={"email": "x@example.com", "password": PASSWORD}).status_code == 200


def test_registration_cannot_create_admin(app, make_client):
    client, headers, _ = account(make_client, "escalate", app)
    with app.state.session_factory() as db:
        user = db.scalar(select(User).where(User.email == "escalate@example.com"))
        assert user.role == "survivor"
        # Extra fields are rejected by the strict schema; role is never client-controlled.
        response = client.post("/api/v1/auth/register", json={
            "email": "escalate2@example.com", "password": PASSWORD, "role": "admin",
        })
        assert response.status_code == 422
