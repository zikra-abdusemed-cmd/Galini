import pytest
from sqlalchemy import create_engine, text
from starlette.websockets import WebSocketDisconnect

from app.core.auth import User, _upsert_supabase_user
from app.core.database import add_professional_verification
from tests.conftest import CSRF, post, start

API = "/api/v1"
CHAT = f"{API}/chat"
CONSULTATION = {
    "provider_id": "provider_unhcr_ethiopia_gbv",
    "contact_preference": "Fictional callback",
    "message": "Fictional private consultation",
    "consent_acknowledged": True,
}


def test_guest_access_and_role_injection(make_client):
    guest = make_client()
    for path in ("/providers", "/emergency-contacts", "/public/assistant/scenarios", "/public/safety-plan"):
        assert guest.get(f"{API}{path}").status_code == 200
    assert guest.post(f"{API}/consultation-requests", json=CONSULTATION).status_code == 401
    assert guest.get(f"{CHAT}/conversations").status_code == 401
    registration = {"email": "fictional@example.com", "password": "fictional-password"}
    for field, value in (("role", "admin"), ("verified", True), ("verified_professional_role", "psychologist")):
        assert guest.post(f"{API}/auth/register", json={**registration, field: value}).status_code == 422
    assert guest.post(f"{API}/auth/register", json=registration).json()["data"]["role"] == "survivor"


def test_admin_directory_access_does_not_grant_private_access(app, make_client, survivor, active_conv):
    admin = make_client()
    registered = admin.post(f"{API}/auth/register", json={
        "email": "fictional-admin@example.com", "password": "fictional-password",
    }).json()["data"]
    with app.state.session_factory() as db:
        db.get(User, registered["id"]).role = "admin"
        db.commit()
    assert admin.get(f"{API}/admin/providers").status_code == 200
    assert survivor.get(f"{API}/admin/providers").status_code == 403
    evidence = survivor.post(f"{API}/evidence", headers=CSRF, data={
        "title": "Private", "category": "message", "notes": "Confidential",
    }).json()["data"]
    session = post(survivor, f"{API}/assistant/sessions").json()["data"]
    assert post(survivor, f"{CHAT}/conversations/{active_conv}/messages", body="Confidential").status_code == 201
    assert admin.get(f"{API}/evidence/{evidence['id']}").status_code == 404
    assert admin.get(f"{API}/assistant/sessions/{session['id']}").status_code == 404
    assert admin.get(f"{CHAT}/conversations/{active_conv}/messages").status_code == 404
    assert admin.get(f"{CHAT}/conversations").status_code == 403
    assert admin.post(
        f"{API}/consultation-requests", json=CONSULTATION, headers={"X-CSRF-Token": registered["csrf_token"]},
    ).status_code == 403


@pytest.mark.parametrize("persona", ["usr_demo_lawyer", "usr_demo_counselor", "usr_demo_therapist", "usr_demo_unverified"])
def test_professionals_cannot_submit_consultations(make_client, persona):
    client = make_client(persona)
    assert post(client, f"{API}/consultation-requests", **CONSULTATION).status_code == 403


def test_credentials_are_role_specific(app, survivor, make_client):
    therapist_id = "usr_demo_therapist"
    therapist = make_client(therapist_id)
    directory = f"{CHAT}/available-professionals"
    assert {p["id"]: p["role"] for p in survivor.get(directory).json()["data"]}[therapist_id] == "therapist"
    assert start(survivor, therapist_id).status_code == 201
    with app.state.session_factory() as db:
        db.get(User, therapist_id).role = "psychologist"
        db.commit()
    assert start(survivor, therapist_id).status_code == 404
    assert therapist.get(f"{CHAT}/conversations").status_code == 403
    with app.state.session_factory() as db:
        db.get(User, therapist_id).verified_professional_role = "psychologist"
        db.commit()
    assert {p["id"]: p["role"] for p in survivor.get(directory).json()["data"]}[therapist_id] == "psychologist"
    conversation = start(survivor, therapist_id).json()["data"]["id"]
    assert post(therapist, f"{CHAT}/conversations/{conversation}/respond", action="accept").status_code == 200


def test_chat_requires_assignment_and_withdraws_access_after_block(survivor, counselor, lawyer, active_conv):
    path = f"{CHAT}/conversations/{active_conv}"
    assert post(survivor, f"{path}/messages", body="Fictional private chat").status_code == 201
    assert counselor.get(f"{path}/messages").status_code == 404
    assert lawyer.get(f"{path}/messages").status_code == 200
    assert post(survivor, f"{path}/block").status_code == 200
    assert lawyer.get(f"{path}/messages").status_code == 404
    assert survivor.get(f"{path}/messages").status_code == 200


def test_email_confirmation_cannot_verify_a_professional(app):
    with app.state.session_factory() as db:
        account = User(email="fictional-psychologist@example.com", role="psychologist")
        db.add(account)
        db.commit()
        _upsert_supabase_user(db, {"email": account.email, "id": "fictional-id", "email_confirmed_at": "confirmed"})
        assert account.verified is True
        assert account.verified_professional_role is None


def test_revocation_blocks_http_and_existing_live_socket(app, survivor, lawyer, active_conv):
    url = f"{CHAT}/conversations/{active_conv}/messages"
    with lawyer.websocket_connect(f"{CHAT}/ws") as socket:
        with app.state.session_factory() as db:
            db.get(User, "usr_demo_lawyer").verified_professional_role = None
            db.commit()
        assert lawyer.get(url).status_code == 404
        assert post(lawyer, url, body="Fictional reply").status_code == 404
        assert post(survivor, url, body="Fictional message after revocation").status_code == 409
        assert post(survivor, f"{CHAT}/conversations/{active_conv}/end").status_code == 200
        socket.send_json({"type": "ping"})
        with pytest.raises(WebSocketDisconnect) as closed:
            socket.receive_json()
        assert closed.value.code == 4403


def test_consultation_uses_session_csrf_and_rejects_ownership_fields(client, app):
    app.state.settings.demo_auth = False
    registered = client.post(f"{API}/auth/register", json={
        "email": "fictional-survivor@example.com", "password": "fictional-password",
    }).json()["data"]
    path = f"{API}/consultation-requests"
    assert post(client, path, **CONSULTATION).json()["error"]["code"] == "CSRF_REJECTED"
    headers = {"X-CSRF-Token": registered["csrf_token"]}
    assert client.post(path, json={**CONSULTATION, "user_id": "another-user"}, headers=headers).status_code == 422
    assert client.post(path, json=CONSULTATION, headers=headers).status_code == 200


def test_legacy_role_backfill_does_not_infer_credentials_from_email_or_other_roles():
    engine = create_engine("sqlite://")
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE users (role TEXT, verified BOOLEAN, is_demo BOOLEAN, password_hash TEXT, email TEXT)"))
        conn.execute(text("""
            INSERT INTO users VALUES
                ('therapist', 1, 1, NULL, NULL),
                ('lawyer', 1, 0, NULL, 'linked@example.com'),
                ('psychologist', 1, 0, 'hash', 'new@example.com'),
                ('survivor', 1, 0, 'hash', 'survivor@example.com')
        """))
        add_professional_verification(conn)
        assert dict(conn.execute(text("SELECT role, verified_professional_role FROM users")).all()) == {
            "therapist": "therapist", "lawyer": None, "psychologist": None, "survivor": None,
        }
        conn.execute(text("UPDATE users SET verified_professional_role = NULL WHERE role = 'therapist'"))
        add_professional_verification(conn)
        assert conn.execute(text("SELECT verified_professional_role FROM users WHERE role = 'therapist'")).scalar() is None
