from __future__ import annotations

from app.modules.safety_plan.content import GROUPS, ITEMS
from tests.conftest import CSRF

S = "/api/v1/safety-plan"
# A link may only point at a page that exists in frontend/app (see AppShell navigation).
KNOWN_ROUTES = {"/home", "/assistant", "/evidence", "/support", "/support/chat", "/safety-plan", "/privacy"}


def patch(c, item, status):
    return c.patch(f"{S}/items/{item}", json={"status": status}, headers=CSRF)


def test_content_has_all_four_languages_and_links_are_real():
    def check(d):
        assert set(d) == {"en", "am", "om", "ti"}
        assert all(value.strip() for value in d.values())
        assert d["om"] != d["en"]
        assert all(any("ሀ" <= ch <= "፿" for ch in d[lang]) for lang in ("am", "ti"))
    for g in GROUPS:
        check(g["title"])
    ids = [i["id"] for i in ITEMS]
    assert ids == [
        "acc_passwords", "acc_mfa", "acc_sessions", "acc_recovery", "acc_privacy",
        "dev_lock", "dev_apps", "dev_location", "rec_keep", "rec_notes", "ppl_trusted",
        "ppl_emergency", "sup_pro", "sup_report", "sup_pin",
    ]
    for i in ITEMS:
        check(i["title"]); check(i["why"])
        if i["caution"]:
            check(i["caution"])
        assert i["link"] is None or i["link"] in KNOWN_ROUTES
        assert i["group"] in {g["id"] for g in GROUPS}


def test_get_plan_starts_empty(survivor):
    d = survivor.get(S).json()["data"]
    assert d["summary"] == {"applicable": len(ITEMS), "complete": 0}
    assert all(i["status"] == "incomplete" for g in d["groups"] for i in g["items"])
    assert set(d["groups"][0]["items"][0]["title"]) == {"en", "am", "om", "ti"}


def test_mark_complete_not_applicable_and_back(survivor):
    first = ITEMS[0]["id"]
    assert patch(survivor, first, "complete").json()["data"]["summary"] == {"applicable": len(ITEMS), "complete": 1}
    assert patch(survivor, ITEMS[1]["id"], "not_applicable").json()["data"]["summary"] == {"applicable": len(ITEMS) - 1, "complete": 1}
    assert patch(survivor, first, "incomplete").json()["data"]["summary"] == {"applicable": len(ITEMS) - 1, "complete": 0}
    assert patch(survivor, first, "complete").status_code == 200
    assert patch(survivor, first, "not_applicable").status_code == 200  # changing an existing mark


def test_progress_persists_across_sessions(survivor, make_client):
    patch(survivor, ITEMS[0]["id"], "complete")
    again = make_client("usr_demo_survivor")
    status = {i["id"]: i["status"] for g in again.get(S).json()["data"]["groups"] for i in g["items"]}
    assert status[ITEMS[0]["id"]] == "complete"


def test_users_cannot_see_or_change_each_others_plans(survivor, survivor2):
    patch(survivor, ITEMS[0]["id"], "complete")
    assert survivor2.get(S).json()["data"]["summary"]["complete"] == 0


def test_validation(survivor):
    assert patch(survivor, "nope", "complete").status_code == 404
    assert patch(survivor, ITEMS[0]["id"], "done").status_code == 422
    r = survivor.patch(f"{S}/items/{ITEMS[0]['id']}", json={"status": "complete", "user_id": "x"}, headers=CSRF)
    assert r.status_code == 422  # mass assignment blocked


def test_reset_deletes_only_my_progress(survivor, survivor2):
    patch(survivor, ITEMS[0]["id"], "complete")
    patch(survivor2, ITEMS[0]["id"], "complete")
    assert survivor.delete(f"{S}/progress", headers=CSRF).json()["data"]["summary"]["complete"] == 0
    assert survivor2.get(S).json()["data"]["summary"]["complete"] == 1


def test_stores_nothing_but_item_and_status(app, survivor):
    from sqlalchemy import inspect
    cols = {c["name"] for c in inspect(app.state.session_factory().get_bind()).get_columns("safety_plan_progress")}
    assert cols == {"user_id", "item_id", "status", "updated_at"}  # no free text can ever be stored


def test_auth_and_csrf(make_client, survivor):
    assert make_client().get(S).status_code == 401
    assert survivor.patch(f"{S}/items/{ITEMS[0]['id']}", json={"status": "complete"}).status_code == 403


def test_plan_links_point_to_existing_galini_areas():
    """Cross-feature links (master prompt §6): records → Evidence Vault, support → directory, reporting → Guidance."""
    links = {item["id"]: item["link"] for item in ITEMS if item["link"]}
    assert set(links.values()) <= KNOWN_ROUTES
    assert links["rec_keep"] == "/evidence" and links["sup_pro"] == "/support" and links["sup_report"] == "/assistant"
