from datetime import timedelta

import pytest
from sqlalchemy import func, select

from app.core.auth import AuthSession
from app.core.database import utcnow
from app.core.models import AssistantMessage, AssistantSession
from app.modules.assistant.engine import build_response
from tests.conftest import CSRF


PUBLIC = "/api/v1/public"
PRIVATE = "/api/v1"


@pytest.mark.parametrize("requested", ["en", "am", "om", "ti"])
def test_guidance_routes_report_actual_content_language(client, survivor, requested):
    session = survivor.post(f"{PRIVATE}/assistant/sessions", json={}, headers=CSRF)
    assert session.status_code == 200
    session_id = session.json()["data"]["id"]
    path = f"{PRIVATE}/assistant/sessions/{session_id}/messages"
    question = {"content": "My account was hacked.", "scenario_id": "account-compromised", "lang": requested}
    public = client.post(f"{PUBLIC}/assistant/answer", json=question)
    private = survivor.post(path, json=question, headers=CSRF)
    expected = build_response(question["content"], question["scenario_id"], requested)
    for response in (public, private):
        assert response.status_code == 200
        answer = response.json()["data"]
        assert answer["lang"] == answer["requested_lang"] == requested
        assert answer["translation_review"] == (None if requested == "en" else "review_required")
        assert answer["sections"] == expected["sections"]
        assert answer["disclaimer"] == expected["disclaimer"]

    invalid = survivor.post(path, json={**question, "lang": "bogus"}, headers=CSRF)
    assert invalid.status_code == 422


@pytest.mark.parametrize("lang", ["en", "am", "om", "ti"])
def test_guest_guidance_uses_engine_without_persisting(app, client, survivor, lang):
    saved = survivor.post(f"{PRIVATE}/assistant/sessions", json={}, headers=CSRF)
    assert saved.status_code == 200

    def counts():
        with app.state.session_factory() as db:
            return tuple(db.scalar(select(func.count()).select_from(model))
                         for model in (AuthSession, AssistantSession, AssistantMessage))

    before = counts()
    scenarios = client.get(f"{PUBLIC}/assistant/scenarios")
    assert scenarios.status_code == 200
    scenario = scenarios.json()["data"]["scenarios"][0]["id"]
    title_key = "title" if lang == "en" else f"title_{lang}"
    disclaimer_key = "disclaimer" if lang == "en" else f"disclaimer_{lang}"
    assert all(s[title_key] for s in scenarios.json()["data"]["scenarios"])
    assert scenarios.json()["data"][disclaimer_key]
    payload = {"content": "Someone is threatening to share my photos.", "scenario_id": scenario, "lang": lang}
    for caller in (client, survivor):
        response = caller.post(f"{PUBLIC}/assistant/answer", json=payload)
        assert response.status_code == 200
        assert response.json()["data"] == build_response(payload["content"], scenario, lang)
        assert response.headers["cache-control"] == "no-store"
        assert "set-cookie" not in response.headers
    assert counts() == before


def test_guest_guidance_rejects_history_and_invalid_input_without_echo(client):
    sentinel = "Synthetic private test value"
    for body in (
        {"content": sentinel, "history": [sentinel]},
        {"content": "   "},
        {"content": sentinel * 200},
        {"content": sentinel, "lang": "invalid"},
    ):
        response = client.post(f"{PUBLIC}/assistant/answer", json=body)
        assert response.status_code == 422
        assert sentinel not in response.text


def test_general_safety_projects_only_static_fields(client, survivor):
    private_plan = survivor.get(f"{PRIVATE}/safety-plan").json()["data"]
    item_id = private_plan["groups"][0]["items"][0]["id"]
    changed = survivor.patch(f"{PRIVATE}/safety-plan/items/{item_id}", json={"status": "complete"}, headers=CSRF)
    assert changed.status_code == 200
    public_plan = client.get(f"{PUBLIC}/safety-plan")
    assert public_plan.status_code == 200
    assert public_plan.json() == survivor.get(f"{PUBLIC}/safety-plan").json()
    groups = public_plan.json()["data"]["groups"]
    assert public_plan.json()["data"]["translation_review"] == {"am": "review_required", "om": "review_required", "ti": "review_required"}
    assert len(groups) == len(private_plan["groups"])
    assert any(item["caution"] for group in groups for item in group["items"])
    for group in groups:
        assert set(group) == {"id", "title", "items"}
        for item in group["items"]:
            assert set(item) == {"id", "title", "why", "caution"}
            assert set(item["title"]) == {"en", "am", "om", "ti"}


def test_guest_routes_do_not_unlock_private_apis(app, client, survivor):
    private_paths = ("/assistant/scenarios", "/assistant/sessions", "/evidence", "/safety-plan",
                     "/chat/conversations", "/privacy/settings", "/auth/me")
    for path in private_paths:
        assert client.get(f"{PRIVATE}{path}").status_code == 401
    assert client.get(f"{PRIVATE}/providers").status_code == 200
    with app.state.session_factory() as db:
        session = db.query(AuthSession).one()
        session.locked = True
        db.commit()
    assert survivor.get(f"{PRIVATE}/assistant/sessions").status_code == 423
    assert survivor.get(f"{PRIVATE}/safety-plan").status_code == 423
    assert survivor.get(f"{PUBLIC}/safety-plan").status_code == 200
    with app.state.session_factory() as db:
        session = db.query(AuthSession).one()
        session.expires_at = utcnow() - timedelta(minutes=1)
        db.commit()
    assert survivor.get(f"{PRIVATE}/assistant/sessions").status_code == 401
    assert survivor.get(f"{PUBLIC}/assistant/scenarios").status_code == 200
