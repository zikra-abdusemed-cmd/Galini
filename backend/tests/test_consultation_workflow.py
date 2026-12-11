from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import select

from app.core.auth import User
from app.modules.support.consultation_models import Consultation, ConsultationNote
from app.shared.audit import AuditEvent
from tests.test_professional_applications import account

OWN = "/api/v1/consultations"
PRO = "/api/v1/professional/consultations"
ADMIN = "/api/v1/admin/consultations"
PROFILE = "/api/v1/professional/profile"
DESCRIPTION = "Fictional private description 683"
CONTACT = "fictional callback preference 543"
NOTE = "Fictional confidential note 112"


def professional(make_client, app, label, role="lawyer", active=True):
    client, headers, user_id = account(make_client, label, app, role)
    with app.state.session_factory() as db:
        db.get(User, user_id).verified_professional_role = role
        db.commit()
    if active:
        assert client.patch(PROFILE, headers=headers, json={"active": True}).status_code == 200
    return client, headers, user_id


def submit(client, headers, **scope):
    result = client.post(OWN, headers=headers, json={
        "category": "lawyer", "description": DESCRIPTION, "contact": CONTACT,
        "consent": {"granted": True, **scope},
    })
    assert result.status_code == 201, result.text
    return result.json()["data"]["id"]


def assign(admin, headers, case_id, professional_id, version=1):
    return admin.post(f"{ADMIN}/{case_id}/assign", headers=headers,
                      json={"version": version, "professional_id": professional_id})


def consent(client, headers, case_id, version, granted, **scope):
    return client.patch(f"{OWN}/{case_id}/consent", headers=headers,
                        json={"version": version, "consent": {"granted": granted, **scope}})


def change(client, headers, case_id, version, status):
    return client.patch(f"{PRO}/{case_id}/status", headers=headers, json={"version": version, "status": status})


def test_anonymity_scope_and_owner_only_access(app, make_client):
    owner, headers, owner_id = account(make_client, "owner", app)
    other, _, _ = account(make_client, "other", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    worker, worker_headers, worker_id = professional(make_client, app, "worker")
    guest = make_client()
    assert guest.get(f"{OWN}/mine").status_code == 401
    body = {"category": "lawyer", "description": DESCRIPTION, "consent": {"granted": False}}
    assert owner.post(OWN, json=body, headers={"X-CSRF-Token": "1"}).status_code == 403
    assert owner.post(OWN, json=body, headers=headers).json()["error"]["code"] == "CONSENT_REQUIRED"
    body["consent"] = {"granted": True}
    assert owner.post(OWN, json={**body, "survivor_id": owner_id}, headers=headers).status_code == 422
    case_id = submit(owner, headers)
    assert other.get(f"{OWN}/{case_id}").status_code == 404
    assert other.get(f"{OWN}/mine").json()["data"]["items"] == []
    assert owner.get(f"{OWN}/{case_id}").json()["data"]["description"] == DESCRIPTION
    assert DESCRIPTION not in owner.get(f"{OWN}/mine").text
    assert worker.get(f"{PRO}/{case_id}").status_code == 404
    assert worker.get(f"{ADMIN}/{case_id}").status_code == 403
    assert admin.get(f"{OWN}/{case_id}").status_code == 403
    assert assign(admin, admin_headers, case_id, worker_id).status_code == 200
    detail = worker.get(f"{PRO}/{case_id}").json()["data"]
    assert detail["description"] is detail["contact"] is detail["survivor_alias"] is None
    assert owner_id not in str(detail)
    assert consent(owner, headers, case_id, 2, True, share_description=True).status_code == 200
    detail = worker.get(f"{PRO}/{case_id}").json()["data"]
    assert detail["description"] == DESCRIPTION and detail["contact"] is None and detail["survivor_alias"] is None
    assert consent(owner, headers, case_id, 3, True, share_contact=True, share_identity=True).status_code == 200
    detail = worker.get(f"{PRO}/{case_id}").json()["data"]
    assert detail["description"] is None and detail["contact"] == CONTACT and detail["survivor_alias"]
    admin_detail = admin.get(f"{ADMIN}/{case_id}")
    assert all(value not in admin_detail.text for value in (DESCRIPTION, CONTACT, owner_id, "credential_summary"))
    assert DESCRIPTION not in admin.get(ADMIN).text
    assert consent(owner, headers, case_id, 4, False).status_code == 200
    assert worker.get(f"{PRO}/{case_id}").status_code == 404
    assert worker.get(PRO).json()["data"]["items"] == []
    assert change(worker, worker_headers, case_id, 5, "accepted").status_code == 404
    assert owner.get(f"{OWN}/{case_id}").json()["data"]["contact"] == CONTACT


def test_assignment_eligibility_and_profile_restrictions(app, make_client):
    owner, headers, owner_id = account(make_client, "owner", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    lawyer, lawyer_headers, lawyer_id = professional(make_client, app, "lawyer", active=False)
    _, _, wrong_id = professional(make_client, app, "counselor", "counselor")
    therapist, _, therapist_id = professional(make_client, app, "therapist", "therapist", active=False)
    case_id = submit(owner, headers)
    assert therapist.get(PROFILE).status_code == 403
    assert lawyer.get(PROFILE).json()["data"]["active"] is False
    assert lawyer.patch(PROFILE, headers=lawyer_headers, json={"active": True, "role": "admin"}).status_code == 422
    for target in (owner_id, lawyer_id, wrong_id, therapist_id, "unknown"):
        assert assign(admin, admin_headers, case_id, target).json()["error"]["code"] == "PROFESSIONAL_INELIGIBLE"
    assert lawyer.patch(PROFILE, headers=lawyer_headers, json={"active": True}).status_code == 200
    assert admin.get(f"{ADMIN}/{case_id}").json()["data"]["eligible_professionals"]["items"][0]["id"] == lawyer_id
    assert assign(admin, admin_headers, case_id, lawyer_id).status_code == 200
    assert lawyer.patch(PROFILE, headers=lawyer_headers, json={"active": False}).status_code == 200
    assert lawyer.get(f"{PRO}/{case_id}").status_code == 404
    with app.state.session_factory() as db:
        db.get(User, lawyer_id).verified_professional_role = None
        db.commit()
    assert lawyer.patch(PROFILE, headers=lawyer_headers, json={"active": True}).status_code == 403


def test_reassignment_resets_consent_and_never_transfers_notes(app, make_client):
    owner, headers, _ = account(make_client, "owner", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    first, first_headers, first_id = professional(make_client, app, "first")
    second, second_headers, second_id = professional(make_client, app, "second")
    case_id = submit(owner, headers, share_description=True)
    assert assign(admin, admin_headers, case_id, first_id).status_code == 200
    notes = f"{PRO}/{case_id}/notes"
    assert change(first, first_headers, case_id, 2, "completed").json()["error"]["code"] == "INVALID_TRANSITION"
    assert first.post(notes, headers=first_headers, json={"version": 2, "body": NOTE}).status_code == 409
    assert change(first, first_headers, case_id, 2, "accepted").status_code == 200
    assert first.post(notes, headers=first_headers, json={"version": 3, "body": NOTE}).status_code == 201
    assert NOTE in first.get(notes).text
    assert second.get(notes).status_code == 404
    assert admin.get(notes).status_code == 403
    assert NOTE not in owner.get(f"{OWN}/{case_id}").text
    assert NOTE not in admin.get(f"{ADMIN}/{case_id}").text
    path = f"{ADMIN}/{case_id}/reassign"
    assert admin.patch(path, headers=admin_headers, json={"version": 3, "professional_id": second_id}).status_code == 200
    survivor_detail = owner.get(f"{OWN}/{case_id}").json()["data"]
    assert survivor_detail["professional_id"] == second_id and survivor_detail["professional_alias"]
    assert survivor_detail["consent"]["granted"] is False
    assert first.get(notes).status_code == 404
    assert second.get(notes).status_code == 404
    assert consent(owner, headers, case_id, 4, True).status_code == 200
    assert second.get(notes).json()["data"]["items"] == []
    assert change(second, second_headers, case_id, 5, "reassignment_required").status_code == 200
    assert admin.patch(path, headers=admin_headers, json={"version": 6, "professional_id": first_id}).status_code == 200
    assert consent(owner, headers, case_id, 7, True).status_code == 200
    assert first.get(notes).json()["data"]["items"] == []
    with app.state.session_factory() as db:
        stored = db.get(Consultation, case_id)
        note = db.scalar(select(ConsultationNote))
        events = db.scalars(select(AuditEvent).where(AuditEvent.target == case_id)).all()
        for plaintext, encrypted in ((DESCRIPTION, stored.description), (CONTACT, stored.contact), (NOTE, note.body)):
            assert encrypted.startswith("gcm1:") and plaintext not in encrypted
            assert all(plaintext not in event.meta for event in events)
        assert any(event.action == "consultation.reassigned" and second_id in event.meta for event in events)


def test_concurrent_assignment_and_cancellation(app, make_client):
    owner, headers, _ = account(make_client, "owner", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    first, _, first_id = professional(make_client, app, "first")
    second, _, second_id = professional(make_client, app, "second")
    case_id = submit(owner, headers)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda target: assign(admin, admin_headers, case_id, target), (first_id, second_id)))
    assert sorted(result.status_code for result in responses) == [200, 409]
    assert sorted(client.get(f"{PRO}/{case_id}").status_code for client in (first, second)) == [200, 404]
    path = f"{OWN}/{case_id}/cancel"
    assert owner.patch(path, headers=headers, json={"version": 1}).json()["error"]["code"] == "VERSION_CONFLICT"
    cancelled = owner.patch(path, headers=headers, json={"version": 2}).json()["data"]
    assert cancelled["status"] == "cancelled" and cancelled["consent"]["granted"] is False
    assert all(client.get(f"{PRO}/{case_id}").status_code == 404 for client in (first, second))
    assert owner.patch(path, headers=headers, json={"version": 3}).json()["error"]["code"] == "INVALID_TRANSITION"


def test_completion_consent_and_pagination(app, make_client):
    owner, headers, _ = account(make_client, "owner", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    worker, worker_headers, worker_id = professional(make_client, app, "worker")
    case_id = submit(owner, headers)
    recent = submit(owner, headers)
    page = owner.get(f"{OWN}/mine?limit=1").json()["data"]
    assert page["has_more"] and page["items"][0]["id"] == recent
    assert owner.get(f"{OWN}/mine?limit=1&offset=1").json()["data"]["items"][0]["id"] == case_id
    assert assign(admin, admin_headers, case_id, worker_id).status_code == 200
    for version, status in enumerate(("accepted", "in_progress", "completed"), 2):
        assert change(worker, worker_headers, case_id, version, status).status_code == 200
    assert admin.get(f"{ADMIN}?status=completed&category=lawyer").json()["data"]["items"][0]["id"] == case_id
    assert owner.patch(f"{OWN}/{case_id}/cancel", headers=headers, json={"version": 5}).status_code == 409
    assert consent(owner, headers, case_id, 5, False).status_code == 200
    assert consent(owner, headers, case_id, 6, True).status_code == 409
    assert worker.get(f"{PRO}/{case_id}/notes").status_code == 404


def test_concurrent_consent_withdrawal_and_note_write(app, make_client):
    owner, headers, _ = account(make_client, "owner", app)
    admin, admin_headers, _ = account(make_client, "admin", app, "admin")
    worker, worker_headers, worker_id = professional(make_client, app, "worker")
    case_id = submit(owner, headers)
    assert assign(admin, admin_headers, case_id, worker_id).status_code == 200
    assert change(worker, worker_headers, case_id, 2, "accepted").status_code == 200
    path = f"{PRO}/{case_id}/notes"
    with ThreadPoolExecutor(max_workers=2) as pool:
        note = pool.submit(worker.post, path, headers=worker_headers, json={"version": 3, "body": NOTE})
        withdrawal = pool.submit(consent, owner, headers, case_id, 3, False)
        assert withdrawal.result().status_code == 200
        assert note.result().status_code in (201, 404, 409)
    assert worker.get(path).status_code == 404
    assert worker.post(path, headers=worker_headers, json={"version": 4, "body": NOTE}).status_code == 404
