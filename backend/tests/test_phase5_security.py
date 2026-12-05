from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from starlette.websockets import WebSocketDisconnect

from app.core.auth import AuthSession
from app.core.database import utcnow
from app.shared.audit import AuditEvent
from tests.conftest import CSRF, ORIGIN


def test_only_configured_browser_origins_can_mutate_sessions(survivor):
    path = "/api/v1/privacy/pin"
    body = {"pin": "2468"}
    assert survivor.put(path, json=body, headers={**CSRF, "origin": "https://example.invalid"}).status_code == 403
    token = survivor.cookies.get("galini_csrf")
    assert survivor.put(path, json=body, headers={"x-csrf-token": token, "origin": ORIGIN}).status_code == 200


def test_browser_origin_is_checked_before_password_login(client):
    response = client.post("/api/v1/auth/login", json={
        "email": "fictional@example.com", "password": "fictional-password",
    }, headers={"origin": "https://example.invalid"})
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "CSRF_REJECTED"


def test_unexpected_errors_are_correlated_without_logging_private_text(app, caplog):
    private = "SYNTHETIC-PRIVATE-EXCEPTION-TEXT"

    @app.get("/api/v1/test-only-error")
    def fail():
        raise RuntimeError(private)

    response = TestClient(app).get("/api/v1/test-only-error")
    assert response.status_code == 500
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["error"]["request_id"] == response.headers["x-request-id"]
    assert response.headers["x-request-id"] in caplog.text
    assert private not in caplog.text
    assert private not in response.text


def test_lock_revokes_recent_password_confirmation(client):
    password = "fictional-vault-password"
    assert client.post("/api/v1/auth/register", json={"email": "fictional-reauth@example.com", "password": password}).status_code == 200
    manifest = "/api/v1/evidence/export/manifest"
    assert client.post("/api/v1/auth/reauthenticate", json={"password": password}, headers=CSRF).status_code == 200
    assert client.get(manifest).status_code == 200
    assert client.put("/api/v1/privacy/pin", json={"pin": "2468"}, headers=CSRF).status_code == 200
    assert client.post("/api/v1/privacy/lock", headers=CSRF).status_code == 200
    assert client.post("/api/v1/privacy/unlock", json={"pin": "2468"}, headers=CSRF).status_code == 200
    assert client.get(manifest).json()["error"]["code"] == "REAUTH_REQUIRED"


def test_guidance_and_consultation_text_are_excluded_from_logs_and_audit(app, survivor, caplog, translator):
    caplog.set_level("INFO")
    guidance_text = "Fictional private guidance sentinel P5"
    consultation_text = "Fictional private consultation sentinel P5"
    session = survivor.post("/api/v1/assistant/sessions", json={}, headers=CSRF).json()["data"]["id"]
    saved = survivor.post(f"/api/v1/assistant/sessions/{session}/messages", json={"content": guidance_text}, headers=CSRF)
    assert saved.status_code == 200
    provider = survivor.get("/api/v1/providers").json()["data"]["items"][0]["id"]
    response = survivor.post("/api/v1/consultation-requests", headers=CSRF, json={
        "provider_id": provider, "contact_preference": "Email", "message": consultation_text,
        "share_incident_summary": False, "consent_acknowledged": True,
    })
    assert response.status_code == 200
    with app.state.session_factory() as db:
        metadata = db.scalars(select(AuditEvent.meta)).all()
    for private in (guidance_text, consultation_text):
        assert private not in caplog.text
        assert all(private not in entry for entry in metadata)
    assert translator.calls == []


def test_logout_closes_the_existing_socket(survivor):
    with survivor.websocket_connect("/api/v1/chat/ws") as ws:
        assert survivor.post("/api/v1/auth/logout", headers=CSRF).status_code == 200
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 4401


@pytest.mark.parametrize(("change", "code"), [("lock", 4423), ("revoke", 4401), ("expire", 4401)])
def test_socket_rechecks_durable_session_before_delivery(app, survivor, lawyer, active_conv, change, code):
    with survivor.websocket_connect("/api/v1/chat/ws") as ws:
        # Model a session change outside this worker's in-memory socket hub.
        with app.state.session_factory() as db:
            session = db.scalar(select(AuthSession).where(AuthSession.user_id == "usr_demo_survivor"))
            assert session is not None
            if change == "lock":
                session.locked = True
            elif change == "expire":
                session.expires_at = utcnow() - timedelta(seconds=1)
            else:
                db.delete(session)
            db.commit()
        assert lawyer.post(
            f"/api/v1/chat/conversations/{active_conv}/messages",
            json={"body": "Fictional new message"}, headers=CSRF,
        ).status_code == 201
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == code
