import io

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.models import ConsultationRequest


def auth_headers(csrf: str) -> dict:
    return {"X-CSRF-Token": csrf}


def register(client: TestClient, email: str = "user@example.com"):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "correct-horse-battery", "display_name": "Ada"},
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


def test_health(client: TestClient):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["data"]["status"] == "ok"


def test_register_and_me(client: TestClient):
    data = register(client, "one@example.com")
    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["data"]["email"] == "one@example.com"
    assert data["csrf_token"]


def test_assistant_returns_disclaimer_and_sources(client: TestClient):
    user = register(client, "guide@example.com")
    session = client.post(
        "/api/v1/assistant/sessions",
        json={"title": "Guidance"},
        headers=auth_headers(user["csrf_token"]),
    )
    assert session.status_code == 200
    session_id = session.json()["data"]["id"]
    message = client.post(
        f"/api/v1/assistant/sessions/{session_id}/messages",
        json={"content": "Someone is threatening to publish private images", "scenario_id": "intimate-image-threat"},
        headers=auth_headers(user["csrf_token"]),
    )
    assert message.status_code == 200
    body = message.json()["data"]["content"]
    assert "not legal advice" in body.lower()
    disclaimer = client.get("/api/v1/assistant/scenarios").json()["data"]["disclaimer"]
    assert body.endswith(disclaimer)
    assert message.json()["data"]["sources"]
    sections = message.json()["data"]["sections"]
    assert [section["id"] for section in sections] == ["immediate_safety", "intimate_images", "evidence"]


def test_evidence_hash_and_isolation(client: TestClient):
    first = register(client, "owner@example.com")
    files = {"file": ("note.txt", io.BytesIO(b"sample-evidence-bytes"), "text/plain")}
    created = client.post(
        "/api/v1/evidence",
        data={"title": "Chat export", "category": "message", "notes": "demo"},
        files=files,
        headers=auth_headers(first["csrf_token"]),
    )
    assert created.status_code == 200, created.text
    evidence_id = created.json()["data"]["id"]
    digest = created.json()["data"]["sha256"]
    assert len(digest) == 64

    verify = client.post(
        f"/api/v1/evidence/{evidence_id}/verify",
        files={"file": ("note.txt", io.BytesIO(b"sample-evidence-bytes"), "text/plain")},
        headers=auth_headers(first["csrf_token"]),
    )
    assert verify.json()["data"]["matches"] is True

    mismatch = client.post(
        f"/api/v1/evidence/{evidence_id}/verify",
        files={"file": ("note.txt", io.BytesIO(b"changed"), "text/plain")},
        headers=auth_headers(first["csrf_token"]),
    )
    assert mismatch.json()["data"]["matches"] is False

    client.post("/api/v1/auth/logout", headers=auth_headers(first["csrf_token"]))
    second = register(client, "other@example.com")
    forbidden = client.get(f"/api/v1/evidence/{evidence_id}", headers=auth_headers(second["csrf_token"]))
    assert forbidden.status_code == 404


def test_providers_are_demo_labeled(client: TestClient):
    user = register(client, "support@example.com")
    listing = client.get("/api/v1/providers", headers=auth_headers(user["csrf_token"]))
    items = listing.json()["data"]["items"]
    assert items
    assert all(item["demonstration"] is True for item in items)


def test_consultation_recording_requires_consent_separate_from_summary_preference(client: TestClient, app):
    user = register(client, "consultation@example.com")
    headers = auth_headers(user["csrf_token"])
    provider = client.get("/api/v1/providers", headers=headers).json()["data"]["items"][0]
    request = {
        "provider_id": provider["id"],
        "contact_preference": "Email",
        "message": "Synthetic consultation message",
        "share_incident_summary": False,
        "consent_acknowledged": False,
    }
    endpoint = "/api/v1/consultation-requests"
    assert client.post(endpoint, json=request, headers=headers).status_code == 422
    with app.state.session_factory() as db:
        assert db.scalar(select(ConsultationRequest)) is None

    request["consent_acknowledged"] = True
    response = client.post(endpoint, json=request, headers=headers)
    assert response.status_code == 200
    assert response.json()["data"]["status"] == "recorded"
    with app.state.session_factory() as db:
        stored = db.get(ConsultationRequest, response.json()["data"]["id"])
        assert stored is not None
        assert stored.message == request["message"]
        assert stored.share_incident_summary is False


def test_safety_plan_progress(client: TestClient):
    user = register(client, "plan@example.com")
    plan = client.get("/api/v1/safety-plan", headers=auth_headers(user["csrf_token"]))
    item_id = plan.json()["data"]["items"][0]["id"]
    updated = client.patch(
        f"/api/v1/safety-plan/items/{item_id}",
        json={"status": "complete"},
        headers=auth_headers(user["csrf_token"]),
    )
    assert updated.json()["data"]["status"] == "complete"


def test_evidence_export_requires_reauth(client: TestClient):
    user = register(client, "export@example.com")
    blocked = client.get("/api/v1/evidence/export/manifest", headers=auth_headers(user["csrf_token"]))
    assert blocked.status_code == 403
    assert blocked.json()["error"]["code"] == "REAUTH_REQUIRED"
    confirmed = client.post(
        "/api/v1/auth/reauthenticate",
        json={"password": "correct-horse-battery"},
        headers=auth_headers(user["csrf_token"]),
    )
    assert confirmed.status_code == 200
    allowed = client.get("/api/v1/evidence/export/manifest", headers=auth_headers(user["csrf_token"]))
    assert allowed.status_code == 200
    assert allowed.json()["data"]["algorithm"] == "SHA-256"


def test_csrf_rejected_without_header(client: TestClient):
    register(client, "csrf@example.com")
    response = client.post("/api/v1/privacy/lock")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "CSRF_REJECTED"


def test_privacy_lock(client: TestClient):
    user = register(client, "lock@example.com")
    pin = client.post("/api/v1/privacy/pin", json={"pin": "2468"}, headers=auth_headers(user["csrf_token"]))
    assert pin.status_code == 200
    locked = client.post("/api/v1/privacy/lock", headers=auth_headers(user["csrf_token"]))
    assert locked.json()["data"]["locked"] is True
    blocked = client.get("/api/v1/safety-plan")
    assert blocked.status_code == 423
    unlocked = client.post(
        "/api/v1/privacy/unlock",
        json={"pin": "2468"},
        headers=auth_headers(user["csrf_token"]),
    )
    assert unlocked.json()["data"]["locked"] is False
