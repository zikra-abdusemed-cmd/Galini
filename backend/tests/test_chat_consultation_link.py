"""Consultation-linked chat: creation rules and immediate revocation on workflow changes."""
from app.modules.chat.models import Conversation
from tests.test_consultation_workflow import assign, change, consent, professional, submit
from tests.test_professional_applications import account

CHAT = "/api/v1/chat/conversations"
PROFILE = "/api/v1/professional/profile"


def start_linked(client, headers, professional_id, consultation_id):
    return client.post(CHAT, headers=headers, json={
        "professional_id": professional_id, "consent": True, "consultation_id": consultation_id,
    })


def setup(app, make_client):
    owner, owner_headers, _ = account(make_client, "link-owner", app)
    admin, admin_headers, _ = account(make_client, "link-admin", app, "admin")
    lawyer, lawyer_headers, lawyer_id = professional(make_client, app, "link-lawyer")
    case_id = submit(owner, owner_headers)
    return owner, owner_headers, admin, admin_headers, lawyer, lawyer_headers, lawyer_id, case_id


def test_linked_conversation_requires_assignment_and_consent(app, make_client):
    owner, owner_headers, admin, admin_headers, lawyer, lawyer_headers, lawyer_id, case_id = setup(app, make_client)

    # Not yet assigned: chat must refuse.
    assert start_linked(owner, owner_headers, lawyer_id, case_id).status_code == 409

    assert assign(admin, admin_headers, case_id, lawyer_id).status_code == 200
    created = start_linked(owner, owner_headers, lawyer_id, case_id)
    assert created.status_code == 201, created.text
    conv = created.json()["data"]
    assert conv["consultation_id"] == case_id and conv["status"] == "pending"

    # Wrong professional for this consultation is refused.
    _, _, counselor_id = professional(make_client, app, "link-counselor", "counselor")
    assert start_linked(owner, owner_headers, counselor_id, case_id).status_code == 409

    # Both participants can open it; messages flow after the professional accepts the chat request.
    assert lawyer.get(f"{CHAT}/{conv['id']}", headers=lawyer_headers).status_code == 200
    assert owner.post(f"{CHAT}/{conv['id']}/messages", headers=owner_headers,
                      json={"body": "hello", "client_msg_id": "m1"}).status_code == 201
    assert lawyer.post(f"{CHAT}/{conv['id']}/respond", headers=lawyer_headers,
                       json={"action": "accept"}).status_code == 200
    assert lawyer.post(f"{CHAT}/{conv['id']}/messages", headers=lawyer_headers,
                       json={"body": "hi", "client_msg_id": "m2"}).status_code == 201


def test_revocation_on_cancel_consent_withdrawal_and_completion(app, make_client):
    owner, owner_headers, admin, admin_headers, lawyer, lawyer_headers, lawyer_id, case_id = setup(app, make_client)
    assert assign(admin, admin_headers, case_id, lawyer_id).status_code == 200
    conv_id = start_linked(owner, owner_headers, lawyer_id, case_id).json()["data"]["id"]

    # Survivor cancels the consultation -> chat disappears for both sides.
    assert owner.patch(f"/api/v1/consultations/{case_id}/cancel", headers=owner_headers,
                       json={"version": 2}).status_code == 200
    assert owner.get(f"{CHAT}/{conv_id}", headers=owner_headers).status_code == 404
    assert lawyer.get(f"{CHAT}/{conv_id}", headers=lawyer_headers).status_code == 404
    assert conv_id not in [c["id"] for c in owner.get(CHAT, headers=owner_headers).json()["data"]]

    # Re-create on a fresh consultation, then withdraw consent -> revoked.
    case2 = submit(owner, owner_headers)
    assert assign(admin, admin_headers, case2, lawyer_id).status_code == 200
    conv2 = start_linked(owner, owner_headers, lawyer_id, case2).json()["data"]["id"]
    assert consent(owner, owner_headers, case2, 2, False).status_code == 200
    assert owner.get(f"{CHAT}/{conv2}", headers=owner_headers).status_code == 404
    assert lawyer.get(f"{CHAT}/{conv2}", headers=lawyer_headers).status_code == 404

    # Re-consent, accept the consultation, complete it -> revoked.
    assert consent(owner, owner_headers, case2, 3, True).status_code == 200
    assert change(lawyer, lawyer_headers, case2, 4, "accepted").status_code == 200
    assert change(lawyer, lawyer_headers, case2, 5, "in_progress").status_code == 200
    conv3 = start_linked(owner, owner_headers, lawyer_id, case2).json()["data"]["id"]
    assert change(lawyer, lawyer_headers, case2, 6, "completed").status_code == 200
    assert owner.get(f"{CHAT}/{conv3}", headers=owner_headers).status_code == 404


def test_revocation_on_reassignment_and_deactivation(app, make_client):
    owner, owner_headers, admin, admin_headers, lawyer, lawyer_headers, lawyer_id, case_id = setup(app, make_client)
    assert assign(admin, admin_headers, case_id, lawyer_id).status_code == 200
    conv_id = start_linked(owner, owner_headers, lawyer_id, case_id).json()["data"]["id"]

    # Reassign to a second lawyer: first loses access, second cannot reuse the old thread.
    second, second_headers, second_id = professional(make_client, app, "link-lawyer2")
    reassign = admin.patch(f"/api/v1/admin/consultations/{case_id}/reassign", headers=admin_headers,
                           json={"version": 2, "professional_id": second_id})
    assert reassign.status_code == 200, reassign.text
    assert lawyer.get(f"{CHAT}/{conv_id}", headers=lawyer_headers).status_code == 404
    assert owner.get(f"{CHAT}/{conv_id}", headers=owner_headers).status_code == 404
    # Message send, history and read receipts are gated by the same check.
    assert lawyer.post(f"{CHAT}/{conv_id}/messages", headers=lawyer_headers,
                       json={"body": "x", "client_msg_id": "post-reassign"}).status_code == 404
    assert owner.get(f"{CHAT}/{conv_id}/messages", headers=owner_headers).status_code == 404
    assert owner.post(f"{CHAT}/{conv_id}/read", headers=owner_headers,
                      json={"up_to_message_id": "msg_any"}).status_code == 404
    # Reassignment resets consent, so even the new professional cannot chat until re-consent.
    assert start_linked(owner, owner_headers, second_id, case_id).status_code == 409
    assert consent(owner, owner_headers, case_id, 3, True).status_code == 200
    conv2 = start_linked(owner, owner_headers, second_id, case_id).json()["data"]["id"]
    assert second.get(f"{CHAT}/{conv2}", headers=second_headers).status_code == 200

    # Deactivating the professional profile revokes chat immediately.
    assert second.patch(PROFILE, headers=second_headers, json={"active": False}).status_code == 200
    assert owner.get(f"{CHAT}/{conv2}", headers=owner_headers).status_code == 404
    assert second.get(f"{CHAT}/{conv2}", headers=second_headers).status_code == 404


def test_unlinked_conversations_are_unaffected(app, make_client):
    owner, owner_headers, _, _, _, _, lawyer_id, _ = setup(app, make_client)
    created = start_linked(owner, owner_headers, lawyer_id, "con_does_not_exist")
    assert created.status_code == 404
    plain = owner.post(CHAT, headers=owner_headers, json={"professional_id": lawyer_id, "consent": True})
    assert plain.status_code == 201
    assert plain.json()["data"]["consultation_id"] is None
