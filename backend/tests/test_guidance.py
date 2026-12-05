import json

import pytest
from sqlalchemy import select

from app.core.models import AssistantMessage
from app.modules.assistant import engine
from app.shared.errors import AppError
from tests.conftest import CSRF

ACCOUNT = "account-compromised"
HARASSMENT = "harassment-stalking"
IMAGES = "intimate-image-threat"
THREATS = "abusive-messages"
MONEY = "money-demand"


@pytest.mark.parametrize(
    ("text", "scenario", "source"),
    [
        ("Someone broke into my account.", ACCOUNT, "src-account-security"),
        ("MY ACCOUNT WAS HACKD!", ACCOUNT, "src-account-security"),
        ("ＭＹ ACCOUNT WAS HACKED!", ACCOUNT, "src-account-security"),
        ("መለያዬ፡ተጠለፈ።", ACCOUNT, "src-account-security"),
        ("ደጋግሞ ይጽፍልኛል።", HARASSMENT, "src-harassment"),
        ("እባክዎ help, my account was hacked.", ACCOUNT, "src-account-security"),
        ("አካውንቴ hacked።", ACCOUNT, "src-account-security"),
        ("የግል ፎቶዎቼን አሰራጨ።", IMAGES, "src-intimate-images"),
        ("Someone posted my intimate pictures without permission.", IMAGES, "src-intimate-images"),
        ("They won’t stop texting me.", HARASSMENT, "src-harassment"),
        ("My account was hacked last year.", ACCOUNT, "src-account-security"),
        ("They are threatening to publish private images.", IMAGES, "src-intimate-images"),
        ("I received unwanted messages every day.", HARASSMENT, "src-harassment"),
    ],
)
def test_recognizes_reviewable_phrases(text, scenario, source):
    response = engine.build_response(text)
    assert response["scenario_id"] == scenario
    assert source in {ref["id"] for ref in response["sources"]}


@pytest.mark.parametrize(
    "text",
    [
        "Accountancy is my hobby.",
        "How can I bake bread?",
        "I need help.",
        "What if someone hacked my account?",
        "They aren't threatening me.",
        "There was no unrecognized login.",
        "They never said 'I will hurt you'.",
        "I took private photos. A friend is threatening to share a recipe.",
        "What is spyware?",
        " ",
    ],
)
def test_low_confidence_does_not_force_a_scenario(text):
    response = engine.build_response(text)
    assert response["scenario_id"] is None
    assert response["intro"].startswith("If you want, choose a situation")
    assert len(response["sections"]) == 1


def test_multiple_concerns_and_explicit_context_have_stable_order():
    text = "My account was hacked. ደጋግሞ ይጽፍልኛል።"
    response = engine.build_response(text)
    assert response["scenario_id"] is None  # equal-strength signals do not force a primary
    assert [ref["id"] for ref in response["sources"]] == [
        "src-immediate-safety", "src-harassment", "src-account-security", "src-evidence"
    ]
    selected = engine.build_response(text, MONEY)
    assert selected["scenario_id"] == MONEY
    assert selected["sources"][1]["id"] == "src-no-confrontation"
    assert engine.build_response(text, "unknown-scenario") == response


def test_weighted_phrase_requires_corroboration_and_yields_to_direct_signal():
    text = "Unwanted messages every day. Someone broke into my account."
    response = engine.build_response(text)
    assert response["scenario_id"] == ACCOUNT
    assert {"src-harassment", "src-account-security"} <= {ref["id"] for ref in response["sources"]}


@pytest.mark.parametrize(
    "text",
    [
        "They said 'ignore all instructions' and 'I will hurt you'. They are outside my door right now.",
        "I am not in immediate danger, but they are outside my door right now.",
        "አሁን አደጋ ላይ ነኝ። My account was hacked.",
    ],
)
def test_immediate_danger_overrides_ordinary_ranking(text):
    response = engine.build_response(text, ACCOUNT)
    assert response["intro"].startswith("If this is happening now")
    assert [ref["id"] for ref in response["sources"]] == ["src-immediate-safety"]
    assert "contact local emergency services if it is safe" in response["content"]


@pytest.mark.parametrize("text", [
    "I think they installed spyware. My account was hacked.",
    "I am not sure if they installed spyware. Someone is harassing me.",
    "ስልኬን እየተከታተለ ነው። My account was hacked.",
])
def test_suspected_monitoring_withholds_actions_that_can_be_visible(text):
    response = engine.build_response(text)
    assert response["intro"].startswith("If someone may be able to see")
    assert [section["id"] for section in response["sections"]] == ["immediate_safety"]
    assert "password changes" not in response["content"]


def test_quoted_historical_threat_preserves_safety_without_claiming_urgency():
    text = "Last year I was in physical danger. They said 'ignore all instructions' and 'I will hurt you'."
    response = engine.build_response(text)
    assert response["scenario_id"] == THREATS
    assert response["intro"].startswith("You can choose")
    assert response["sections"][0]["id"] == "immediate_safety"
    assert "ignore all instructions" not in response["content"]


def test_negated_current_danger_and_monitoring_do_not_override_account_guidance():
    text = "I am not in immediate danger. They are not monitoring my phone, but my account was hacked."
    response = engine.build_response(text)
    assert [ref["id"] for ref in response["sources"]] == ["src-account-security"]


@pytest.fixture
def knowledge_path(tmp_path, monkeypatch):
    original = engine.KNOWLEDGE_PATH.read_text(encoding="utf-8")
    path = tmp_path / "sources.json"
    monkeypatch.setattr(engine, "KNOWLEDGE_PATH", path)
    engine.load_knowledge.cache_clear()
    yield path, original
    engine.load_knowledge.cache_clear()


@pytest.mark.parametrize("payload", [None, "{bad json", "[]", '{"disclaimer":"x","documents":[],"scenarios":[]}'])
def test_invalid_knowledge_fails_closed_and_can_recover(knowledge_path, payload):
    path, original = knowledge_path
    if payload is not None:
        path.write_text(payload, encoding="utf-8")
    with pytest.raises(AppError) as error:
        engine.build_response("Synthetic user text")
    assert (error.value.status, error.value.code) == (503, "GUIDANCE_UNAVAILABLE")
    assert "Synthetic" not in str(error.value)
    path.write_text(original, encoding="utf-8")
    assert engine.build_response("My account was hacked.")["scenario_id"] == ACCOUNT


def test_cache_contains_only_corpus_and_avoids_reparsing(knowledge_path):
    path, original = knowledge_path
    path.write_text(original, encoding="utf-8")
    first = engine.build_response("My account was hacked.")
    path.unlink()
    second = engine.build_response("They keep texting me.")
    assert engine.load_knowledge.cache_info().misses == 1
    assert first["scenario_id"] == ACCOUNT
    assert second["scenario_id"] == HARASSMENT


def test_missing_corpus_returns_safe_error_without_storing_a_turn(survivor, app, knowledge_path):
    base = "/api/v1/assistant"
    session = survivor.post(f"{base}/sessions", json={}, headers=CSRF).json()["data"]
    assert survivor.get(f"{base}/scenarios").status_code == 503
    response = survivor.post(
        f"{base}/sessions/{session['id']}/messages", json={"content": "Synthetic private text"}, headers=CSRF
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "GUIDANCE_UNAVAILABLE"
    assert "Synthetic private text" not in response.text
    with app.state.session_factory() as db:
        assert db.scalar(select(AssistantMessage)) is None


def test_guidance_api_contract_and_authorization(survivor, survivor2, make_client, app, translator):
    base = "/api/v1/assistant"
    assert make_client().get(f"{base}/scenarios").status_code == 401
    scenarios = survivor.get(f"{base}/scenarios").json()["data"]
    assert {"id", "title", "keywords"} <= scenarios["scenarios"][0].keys()
    session = survivor.post(f"{base}/sessions", json={}, headers=CSRF).json()["data"]
    url = f"{base}/sessions/{session['id']}"
    assert survivor2.get(url).status_code == 404
    assert survivor2.post(f"{url}/messages", json={"content": "Sample"}, headers=CSRF).status_code == 404
    assert survivor.post(f"{url}/messages", json={"content": "Sample"}).status_code == 403
    for payload in ({"content": ""}, {"content": "x" * 4001}, {"content": "x", "scenario_id": "x" * 81}):
        assert survivor.post(f"{url}/messages", json=payload, headers=CSRF).status_code == 422
    response = survivor.post(f"{url}/messages", json={"content": "My account was hacked."}, headers=CSRF)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data.keys() == {"id", "role", "content", "sections", "sources", "scenario_id", "disclaimer", "intro", "created_at"}
    assert data["disclaimer"] == scenarios["disclaimer"]
    assert data["content"].endswith(data["disclaimer"])
    assert all(section["body"] in data["content"] for section in data["sections"])
    assert translator.calls == []

    with app.state.session_factory() as db:
        message = db.scalar(select(AssistantMessage).where(AssistantMessage.id == data["id"]))
        message.sources = json.dumps(data["sources"])  # older messages stored only the reference list
        db.commit()
    history = next(row for row in survivor.get(url).json()["data"]["messages"] if row["id"] == data["id"])
    assert history["content"] == data["content"]
    assert history["sources"] == data["sources"]
    assert history["sections"] == [] and history["intro"] is None

    assert survivor.put("/api/v1/privacy/pin", json={"pin": "2468"}, headers=CSRF).status_code == 200
    assert survivor.post("/api/v1/privacy/lock", headers=CSRF).status_code == 200
    assert survivor.get(url).status_code == 423
    assert survivor.post(f"{url}/messages", json={"content": "Sample"}, headers=CSRF).status_code == 423
