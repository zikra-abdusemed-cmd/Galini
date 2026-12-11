import io

from fastapi.testclient import TestClient


def auth_headers(csrf: str) -> dict:
    return {"X-CSRF-Token": csrf}


def register(client: TestClient, email: str = "user@example.com"):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "correct-horse-battery", "display_name": "Ada"},
    )
    assert response.status_code == 200, response.text
    from app.core.auth import User
    with client.app.state.session_factory() as db:
        account = db.get(User, response.json()["data"]["id"])
        account.verified = True
        db.commit()
    return response.json()["data"]


def test_health(client: TestClient):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["data"]["status"] == "ok"


def test_email_verification_and_public_assistance(client: TestClient, monkeypatch):
    from app.core import auth
    sent = []
    monkeypatch.setattr(auth, "_send_verification", lambda email, token: sent.append((email, token)))
    response = client.post("/api/v1/auth/register", json={"email":"pending@example.com", "password":"correct-horse-battery"})
    assert response.status_code == 200 and response.json()["data"]["verification_pending"]
    assert sent and sent[0][0] == "pending@example.com"
    assert client.post("/api/v1/auth/login", json={"email":"pending@example.com", "password":"correct-horse-battery"}).json()["error"]["code"] == "EMAIL_VERIFICATION_REQUIRED"
    headers = auth_headers(response.json()["data"]["csrf_token"])
    assert client.get("/api/v1/evidence", headers=headers).status_code == 403
    assert client.get("/api/v1/providers").status_code == 200
    assert client.get("/api/v1/emergency-contacts").json()["data"]["items"]
    assert client.post("/api/v1/assistant/guidance", json={"content":"I need help"}).status_code == 200
    generic_resend = client.post("/api/v1/auth/resend-verification", json={"email":"not-an-account@example.com"})
    assert "If an unverified account exists" in generic_resend.json()["data"]["message"]
    invalid = client.post("/api/v1/auth/verify-email", json={"token":"x" * 40})
    assert invalid.status_code == 400
    expired = client.post("/api/v1/auth/register", json={"email":"expired@example.com", "password":"correct-horse-battery"})
    expired_token = sent[-1][1]
    from app.core.auth import EmailVerificationToken
    from app.core.database import utcnow
    from datetime import timedelta
    with client.app.state.session_factory() as db:
        record = db.get(EmailVerificationToken, __import__("hashlib").sha256(expired_token.encode()).hexdigest())
        record.expires_at = utcnow() - timedelta(seconds=1)
        db.commit()
    assert client.post("/api/v1/auth/verify-email", json={"token":expired_token}).status_code == 400
    assert client.post("/api/v1/auth/verify-email", json={"token":sent[0][1]}).json()["data"]["verified"]
    assert client.post("/api/v1/auth/verify-email", json={"token":sent[0][1]}).status_code == 400
    logged_in = client.post("/api/v1/auth/login", json={"email":"pending@example.com", "password":"correct-horse-battery"})
    assert logged_in.status_code == 200 and logged_in.json()["data"]["verified"]


def test_guidance_message_is_encrypted_at_rest(client: TestClient):
    from sqlalchemy import select
    from app.core.models import AssistantMessage
    user = register(client, "encrypted-guidance@example.com")
    headers = auth_headers(user["csrf_token"])
    session_id = client.post("/api/v1/assistant/sessions", json={}, headers=headers).json()["data"]["id"]
    secret = "fictional private survivor guidance text"
    response = client.post(f"/api/v1/assistant/sessions/{session_id}/messages", json={"content":secret}, headers=headers)
    assert response.status_code == 200
    with client.app.state.session_factory() as db:
        stored = db.scalars(select(AssistantMessage).where(AssistantMessage.role == "user")).first()
        assert secret not in stored.content and stored.content.startswith("gcm1:")
    history = client.get(f"/api/v1/assistant/sessions/{session_id}", headers=headers).json()["data"]
    assert any(secret == message["content"] for message in history["messages"])


def test_consultation_is_consent_gated_encrypted_and_not_sent(client: TestClient):
    from sqlalchemy import select
    from app.core.models import ConsultationRequest, Provider
    user = register(client, "consultation@example.com")
    headers = auth_headers(user["csrf_token"])
    with client.app.state.session_factory() as db:
        provider = db.scalar(select(Provider).where(Provider.id == "provider_unhcr_ethiopia_gbv"))
        provider_id = provider.id
    body = {"provider_id":provider_id,"contact_preference":"fictional callback request", "message":"fictional private text",
            "share_incident_summary":False,"consent_acknowledged":False}
    assert client.post("/api/v1/consultation-requests", json=body, headers=headers).status_code == 422
    body["consent_acknowledged"] = True
    result = client.post("/api/v1/consultation-requests", json=body, headers=headers)
    assert result.status_code == 200 and "No information was transmitted" in result.json()["data"]["note"]
    with client.app.state.session_factory() as db:
        row = db.scalars(select(ConsultationRequest)).first()
        assert "fictional private text" not in row.message
        assert row.encrypted_message and row.encrypted_contact_preference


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
    assert "article" not in body.lower() or "does not list specific statutes" in body.lower()
    assert message.json()["data"]["sources"]
    sections = message.json()["data"]["sections"]
    assert len(sections) == 6
    assert sections[0]["id"] == "immediate_safety"



def test_assistant_answers_in_amharic(client: TestClient):
    user = register(client, "guide-am@example.com")
    headers = auth_headers(user["csrf_token"])
    session_id = client.post("/api/v1/assistant/sessions", json={"title": "Guidance"}, headers=headers).json()["data"]["id"]
    message = client.post(
        f"/api/v1/assistant/sessions/{session_id}/messages",
        json={"content": "አንድ ሰው ገንዘብ እየጠየቀ ነው", "lang": "am"},
        headers=headers,
    )
    assert message.status_code == 200
    data = message.json()["data"]
    assert "የሕግ ምክር አይደለም" in data["content"]
    assert "ገንዘብ እየጠየቀ" in data["content"]  # the Amharic keywords matched the money-demand scenario
    assert data["sections"][0]["title"] == "አፋጣኝ የደህንነት ጉዳዮች"
    scenarios = client.get("/api/v1/assistant/scenarios", headers=headers).json()["data"]
    assert all(item["title_am"] for item in scenarios["scenarios"])
    assert scenarios["disclaimer_am"]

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


def test_providers_are_source_checked_and_unconfirmed_contacts_withheld(client: TestClient):
    user = register(client, "support@example.com")
    listing = client.get("/api/v1/providers", headers=auth_headers(user["csrf_token"]))
    items = listing.json()["data"]["items"]
    assert len(items) == 6
    assert all(item["demonstration"] is False for item in items)
    assert all(item["verification_source"].startswith("https://") for item in items)
    assert all(not item["verified"] for item in items)  # No provider was directly contacted.
    assert all(item["phone_number"] is None for item in items if item["phone_verification_status"] == "PENDING_VERIFICATION")
    assert all(item["email"] is None for item in items if item["email_verification_status"] == "PENDING_VERIFICATION")
    assert client.get("/api/v1/providers/provider_demo_legal").status_code == 404


def test_emergency_contact_status_and_live_links(client: TestClient):
    items = client.get("/api/v1/emergency-contacts").json()["data"]["items"]
    assert {item["number"] for item in items} == {"911", "991", "907", "7711", "6388"}
    assert next(item for item in items if item["number"] == "7711")["tel"] is None
    assert next(item for item in items if item["number"] == "6388")["verification_status"] == "INACTIVE"
    assert next(item for item in items if item["number"] == "6388")["tel"] is None
    assert "929" not in {item["number"] for item in items}


def test_provider_admin_endpoints_require_admin_role(client: TestClient):
    user = register(client, "provider-admin-check@example.com")
    headers = auth_headers(user["csrf_token"])
    assert client.get("/api/v1/admin/providers", headers=headers).status_code == 403
    assert client.get("/api/v1/admin/providers/review-due", headers=headers).status_code == 403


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


def test_support_directory_is_seeded_without_demo_sign_in(tmp_path):
    """Production-like startup seeds source-backed listings without demo sign-in."""
    import os

    from app.core.config import Settings
    from app.main import create_app

    settings = Settings(env="production-like", database_url=f"sqlite:///{tmp_path / 'p.db'}", chat_key=os.urandom(32),
                        demo_auth=False, allowed_origins=("http://localhost:3000",), idle_timeout_minutes=30,
                        absolute_session_hours=12)
    app = create_app(settings)
    for _ in range(2):  # a restart must not duplicate listings
        with TestClient(app, headers={"origin": "http://localhost:3000"}) as c:
            user = register(c, "seed@example.com") if _ == 0 else None
            if user is None:
                c.post("/api/v1/auth/login", json={"email": "seed@example.com", "password": "correct-horse-battery"},
                       headers={"x-galini-csrf": "1"})
            items = c.get("/api/v1/providers", headers={"x-galini-csrf": "1"}).json()["data"]["items"]
            assert len(items) == 6
            assert {item["service_type"] for item in items} >= {"legal-assistance", "shelter", "medical", "psychosocial", "gbv-survivor-support"}
            assert all(not item["demonstration"] and not item["verified"] for item in items)
