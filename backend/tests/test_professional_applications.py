from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import func, select
from starlette.websockets import WebSocketDisconnect

from app.core.auth import AuthSession, User
from app.modules.professional_applications.models import ProfessionalApplication
from app.shared.audit import AuditEvent, verify_chain
from app.shared.errors import AppError

OWN = "/api/v1/professional-applications"
ADMIN = "/api/v1/admin/professional-applications"
PASSWORD = "fictional-test-password"
CREDENTIALS = "Fictional training and licence reference 58307"
REASON = "Fictional internal verification reference 345"
BODY = {"requested_role": "psychologist", "credential_summary": CREDENTIALS}


def account(make_client, label, app, role="survivor"):
    client = make_client()
    response = client.post("/api/v1/auth/register", json={
        "email": f"{label}@example.com", "password": PASSWORD,
    })
    assert response.status_code == 200
    data = response.json()["data"]
    if role != "survivor":
        with app.state.session_factory() as db:
            db.get(User, data["id"]).role = role
            db.commit()
    return client, {"X-CSRF-Token": data["csrf_token"]}, data["id"]


def submit(client, headers):
    response = client.post(OWN, headers=headers, json=BODY)
    assert response.status_code == 201, response.text
    return response.json()["data"]["id"]


def test_application_guards_and_withdrawal(make_client, app, survivor):
    guest = make_client()
    assert guest.get(f"{OWN}/me").status_code == 401
    assert guest.get(ADMIN).status_code == 401
    assert survivor.get(f"{OWN}/me").status_code == 403
    applicant, headers, user_id = account(make_client, "applicant", app)
    outsider, outsider_headers, _ = account(make_client, "outsider", app)
    assert applicant.get(f"{OWN}/me").json() == {"data": None}
    assert applicant.delete(f"{OWN}/me", headers=headers).json() == {"data": None}
    assert applicant.post(OWN, json=BODY, headers={"X-CSRF-Token": "1"}).status_code == 403
    for change in ({"requested_role": "therapist"}, {"requested_role": "admin"}, {"user_id": user_id},
                   {"credential_summary": "   "}, {"verified_professional_role": "psychologist"}):
        assert applicant.post(OWN, json={**BODY, **change}, headers=headers).status_code == 422
    application_id = submit(applicant, headers)
    assert applicant.post(OWN, json=BODY, headers=headers).status_code == 409
    assert outsider.get(f"{ADMIN}/{application_id}").status_code == 403
    assert outsider.delete(f"{OWN}/me", headers=outsider_headers).json() == {"data": None}
    assert applicant.get(f"{OWN}/me").json()["data"]["status"] == "pending"
    assert applicant.delete(f"{OWN}/me", headers=headers).json()["data"]["status"] == "withdrawn"
    assert applicant.delete(f"{OWN}/me", headers=headers).status_code == 409
    assert submit(applicant, headers) != application_id
    assert applicant.get("/api/v1/auth/me").json()["data"]["role"] == "survivor"


def test_approval_encrypts_data_and_revokes_sessions_and_chat(make_client, app):
    applicant, headers, user_id = account(make_client, "applicant", app)
    admin, admin_headers, _ = account(make_client, "reviewer", app, "admin")
    reviewer_path = f"{ADMIN}/{submit(applicant, headers)}"
    listing = admin.get(ADMIN)
    assert CREDENTIALS not in listing.text and "credential_summary" not in listing.text
    assert "no-store" in listing.headers["cache-control"]
    assert CREDENTIALS not in applicant.get(f"{OWN}/me").text
    assert admin.get(reviewer_path).json()["data"]["credential_summary"] == CREDENTIALS
    assert admin.post(f"{reviewer_path}/approve", json={"credentials_verified": True}).status_code == 403
    assert admin.post(f"{reviewer_path}/approve", headers=admin_headers, json={"credentials_verified": False}).status_code == 422
    second = make_client()
    assert second.post("/api/v1/auth/login", json={"email": "applicant@example.com", "password": PASSWORD}).status_code == 200
    with applicant.websocket_connect("/api/v1/chat/ws") as socket:
        response = admin.post(f"{reviewer_path}/approve", headers=admin_headers,
                              json={"credentials_verified": True, "reason": REASON})
        assert response.status_code == 200, response.text
        assert response.json()["data"]["status"] == "approved"
        with pytest.raises(WebSocketDisconnect) as closed:
            socket.receive_json()
        assert closed.value.code == 4401
    assert applicant.get(f"{OWN}/me").status_code == 401
    assert second.get("/api/v1/auth/me").status_code == 401
    assert REASON not in admin.get(ADMIN).text
    assert admin.get(reviewer_path).json()["data"]["review_reason"] == REASON
    with app.state.session_factory() as db:
        row = db.scalar(select(ProfessionalApplication))
        assert row.credential_summary.startswith("gcm1:") and CREDENTIALS not in row.credential_summary
        assert row.review_reason.startswith("gcm1:") and REASON not in row.review_reason
        event = db.scalar(select(AuditEvent).where(AuditEvent.action == "professional_application.approved"))
        assert event.target == row.id and event.meta == "{}"
        assert verify_chain(db) is None
        user = db.get(User, user_id)
        assert user.role == user.verified_professional_role == "psychologist"
    assert applicant.post("/api/v1/auth/login", json={"email": "applicant@example.com", "password": PASSWORD}).status_code == 200
    assert applicant.get(f"{OWN}/me").json()["data"]["status"] == "approved"


def test_admin_self_review_and_locked_admin_are_denied(make_client, app):
    applicant, headers, user_id = account(make_client, "future-admin", app)
    path = f"{ADMIN}/{submit(applicant, headers)}"
    with app.state.session_factory() as db:
        db.get(User, user_id).role = "admin"
        db.commit()
    assert applicant.post(f"{path}/approve", headers=headers, json={"credentials_verified": True}).status_code == 403
    assert applicant.post(f"{path}/reject", headers=headers, json={"reason": REASON}).status_code == 403
    with app.state.session_factory() as db:
        db.scalar(select(AuthSession).where(AuthSession.user_id == user_id)).locked = True
        db.commit()
    assert applicant.get(path).status_code == 423


def test_rejection_and_withdrawal_do_not_grant_credentials(make_client, app):
    applicant, headers, _ = account(make_client, "applicant", app)
    admin, admin_headers, _ = account(make_client, "reviewer", app, "admin")
    path = f"{ADMIN}/{submit(applicant, headers)}"
    assert admin.post(f"{path}/reject", headers=admin_headers, json={"reason": "  "}).status_code == 422
    assert admin.post(f"{path}/reject", headers=admin_headers, json={"reason": REASON}).json()["data"]["status"] == "rejected"
    assert admin.get(path).json()["data"]["review_reason"] == REASON
    assert REASON not in applicant.get(f"{OWN}/me").text
    path = f"{ADMIN}/{submit(applicant, headers)}"
    assert applicant.delete(f"{OWN}/me", headers=headers).status_code == 200
    assert admin.post(f"{path}/approve", headers=admin_headers, json={"credentials_verified": True}).status_code == 409
    me = applicant.get("/api/v1/auth/me").json()["data"]
    assert me["role"] == "survivor" and not me["verified"]


def test_approval_rolls_back_if_audit_fails(make_client, app, monkeypatch):
    applicant, headers, user_id = account(make_client, "applicant", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    application_id = submit(applicant, headers)

    def fail(*args, **kwargs):
        raise AppError(500, "AUDIT_ERROR", "Audit unavailable.")

    monkeypatch.setattr("app.modules.professional_applications.router.audit.record", fail)
    response = admin.post(f"{ADMIN}/{application_id}/approve", headers=admin_headers, json={"credentials_verified": True})
    assert response.status_code == 500
    assert applicant.get(f"{OWN}/me").json()["data"]["status"] == "pending"
    with app.state.session_factory() as db:
        user = db.get(User, user_id)
        assert user.role == "survivor" and user.verified_professional_role is None


def test_concurrent_submissions_and_conflicting_decisions(make_client, app):
    applicant, headers, user_id = account(make_client, "applicant", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = list(executor.map(lambda _: applicant.post(OWN, headers=headers, json=BODY), range(2)))
        assert sorted(response.status_code for response in responses) == [201, 409]
        with app.state.session_factory() as db:
            assert db.scalar(select(func.count()).select_from(ProfessionalApplication)) == 1
        application_id = next(response.json()["data"]["id"] for response in responses if response.status_code == 201)
        path = f"{ADMIN}/{application_id}"
        approval = executor.submit(admin.post, f"{path}/approve", headers=admin_headers, json={"credentials_verified": True})
        rejection = executor.submit(admin.post, f"{path}/reject", headers=admin_headers, json={"reason": REASON})
        assert sorted(response.result().status_code for response in (approval, rejection)) == [200, 409]
    with app.state.session_factory() as db:
        row = db.get(ProfessionalApplication, application_id)
        user = db.get(User, user_id)
        if row.status == "approved":
            assert user.role == user.verified_professional_role == "psychologist"
        else:
            assert row.status == "rejected"
            assert user.role == "survivor" and user.verified_professional_role is None
            assert row.review_reason.startswith("gcm1:") and REASON not in row.review_reason
        assert verify_chain(db) is None
