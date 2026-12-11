from datetime import timedelta
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.models import AuthSession, EvidenceRecord
from app.core.security import decrypt_bytes, hash_token, utcnow
from app.main import app


EVIDENCE = "/api/v1/evidence"
PASSWORD = "fictional-test-password"


def signed_in(client: TestClient, name: str) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": f"{name}-{uuid4().hex}@example.com", "password": PASSWORD},
    )
    assert response.status_code == 200
    from app.core.auth import User
    with app.state.session_factory() as db:
        db.get(User, response.json()["data"]["id"]).verified = True
        db.commit()
    session_cookie = next(
        value for value in response.headers.get_list("set-cookie")
        if value.startswith("galini_session=")
    ).lower()
    assert "httponly" in session_cookie
    assert "samesite=lax" in session_cookie
    return {"X-CSRF-Token": response.json()["data"]["csrf_token"]}


@pytest.mark.parametrize(
    ("method", "suffix"),
    [
        ("GET", ""),
        ("POST", ""),
        ("GET", "/fictional-id"),
        ("POST", "/fictional-id/verify"),
        ("GET", "/export/manifest"),
        ("DELETE", "/fictional-id"),
    ],
)
def test_evidence_requires_session(client, method, suffix):
    assert TestClient(app).request(method, EVIDENCE + suffix).status_code == 401


def test_evidence_owner_and_sensitive_actions(client):
    owner = TestClient(app)
    other = TestClient(app)
    owner_headers = signed_in(owner, "evidence-security-owner")
    other_headers = signed_in(other, "evidence-security-other")
    data = {"title": "Fictional upload", "category": "message"}
    files = {"file": ("example.txt", b"fictional test contents", "text/plain")}

    assert owner.post(EVIDENCE, data=data, files=files).status_code == 403
    created = owner.post(EVIDENCE, data=data, files=files, headers=owner_headers)
    assert created.status_code == 200
    evidence_id = created.json()["data"]["id"]
    path = f"{EVIDENCE}/{evidence_id}"
    assert owner.get(path).headers["cache-control"] == "no-store"
    with SessionLocal() as db:
        record = db.get(EvidenceRecord, evidence_id)
        blob = (Path(get_settings().upload_dir) / record.stored_filename).read_bytes()
        assert blob != files["file"][1]
        assert decrypt_bytes(blob) == files["file"][1]

    assert owner.delete(path, headers=owner_headers).json()["error"]["code"] == "REAUTH_REQUIRED"
    assert other.get(EVIDENCE).json()["data"]["items"] == []
    assert other.get(path).status_code == 404
    assert other.post(f"{path}/verify", files=files, headers=other_headers).status_code == 404
    for account, headers in [(owner, owner_headers), (other, other_headers)]:
        assert account.post(
            "/api/v1/auth/reauthenticate", json={"password": PASSWORD}, headers=headers
        ).status_code == 200

    manifest = other.get(f"{EVIDENCE}/export/manifest")
    assert manifest.status_code == 200
    assert manifest.json()["data"]["items"] == []
    assert other.delete(path, headers=other_headers).status_code == 404
    assert owner.delete(path).status_code == 403
    assert owner.get(path).status_code == 200
    assert owner.delete(path, headers=owner_headers).status_code == 200


def test_evidence_rejects_locked_and_expired_sessions(client):
    account = TestClient(app)
    headers = signed_in(account, "evidence-security-expiry")
    assert account.post("/api/v1/privacy/pin", json={"pin": "2468"}, headers=headers).status_code == 200
    assert account.post("/api/v1/privacy/lock", headers=headers).status_code == 200
    assert account.get(EVIDENCE).status_code == 423
    token = account.cookies.get(get_settings().session_cookie_name)
    with SessionLocal() as db:
        session = db.scalar(select(AuthSession).where(AuthSession.token_hash == hash_token(token)))
        session.expires_at = utcnow() - timedelta(minutes=1)
        db.commit()
    response = account.get(EVIDENCE)
    assert response.status_code == 401
    assert response.json()["error"]["code"] in {"SESSION_EXPIRED", "UNAUTHENTICATED"}


def test_evidence_upload_validates_content_and_size(client, monkeypatch):
    account = TestClient(app)
    headers = signed_in(account, "evidence-security-file")
    data = {"title": "Fictional file", "category": "screenshot"}
    monkeypatch.setattr(get_settings(), "max_upload_bytes", 16)
    for filename, content, mime, status in [
        ("image.png", b"fictional text", "image/png", 422),
        ("empty.txt", b"", "text/plain", 422),
        ("large.txt", b"x" * 17, "text/plain", 413),
        ("image.png", b"\x89PNG\r\n\x1a\n", "application/octet-stream", 200),
    ]:
        response = account.post(
            EVIDENCE, data=data, files={"file": (filename, content, mime)}, headers=headers
        )
        assert response.status_code == status
    evidence_id = response.json()["data"]["id"]
    too_large = account.post(
        f"{EVIDENCE}/{evidence_id}/verify",
        files={"file": ("large.txt", b"x" * 17, "text/plain")},
        headers=headers,
    )
    assert too_large.status_code == 413
