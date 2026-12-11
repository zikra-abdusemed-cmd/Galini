from sqlalchemy import select

from app.core.auth import AuthSession, User
from app.shared.audit import record
from tests.test_consultation_workflow import assign, professional, submit
from tests.test_professional_applications import account

BASE = "/api/v1/admin"
PATHS = ("/overview", "/users", "/activity", "/providers", "/consultations", "/professional-applications")


def test_dashboard_apis_require_unlocked_nondemo_admin(app, make_client, survivor):
    guest = make_client()
    pro, _, _ = professional(make_client, app, "lawyer")
    admin, _, admin_id = account(make_client, "administrator", app, "admin")
    for path in PATHS:
        assert guest.get(BASE + path).status_code == 401
        assert survivor.get(BASE + path).status_code == 403
        assert pro.get(BASE + path).status_code == 403
        assert admin.get(BASE + path).status_code == 200
    with app.state.session_factory() as db:
        db.get(User, "usr_demo_survivor").role = "admin"
        db.scalar(select(AuthSession).where(AuthSession.user_id == admin_id)).locked = True
        db.commit()
    for path in PATHS:
        assert survivor.get(BASE + path).status_code == 403
        assert admin.get(BASE + path).status_code == 423


def test_dashboard_reads_database_and_omits_private_records(app, make_client):
    owner, owner_headers, owner_id = account(make_client, "fictional-owner", app)
    admin, _, admin_id = account(make_client, "administrator", app, "admin")
    _, _, worker_id = professional(make_client, app, "counselor", "counselor")
    _, _, lawyer_id = professional(make_client, app, "lawyer")
    assert worker_id != lawyer_id
    case_id = submit(owner, owner_headers)
    app_response = owner.post("/api/v1/professional-applications", headers=owner_headers,
                              json={"requested_role": "lawyer", "credential_summary": "Private fictional credential"})
    assert app_response.status_code == 201
    with app.state.session_factory() as db:
        record(db, admin_id, "consultation.assigned", "Private target",
               {"description": "Private fictional description", "email": "fictional@example.com"})
        record(db, owner_id, "evidence.downloaded", owner_id)
        db.commit()
    overview = admin.get(f"{BASE}/overview")
    assert overview.status_code == 200 and "no-store" in overview.headers["cache-control"]
    data = overview.json()["data"]
    assert data["users_by_role"]["admin"] == 1 and data["pending_professional_applications"] == 1
    assert data["approved_professionals"] == 2 and data["providers_by_verification"]["SOURCE_CHECKED"] > 0
    assert data["consultations"] == [{"category": "lawyer", "status": "submitted", "count": 1}]
    activity = admin.get(f"{BASE}/activity?limit=1").json()["data"]["items"]
    assert activity and set(activity[0]) == {"id", "at", "action"}
    assert activity[0]["action"] == "consultation.assigned" and data["recent_activity"] == activity
    assert all(value not in overview.text for value in (case_id, owner_id, "fictional@example.com", "Private target"))
    people = admin.get(f"{BASE}/users", params={"q": owner_id}).json()["data"]["items"]
    assert len(people) == 1 and people[0]["id"] == owner_id and people[0]["session_status"] == "active"
    assert set(people[0]) == {"id", "alias", "role", "is_demo", "verified", "created_at", "session_status"}
    assert admin.get(f"{BASE}/users", params={"role": "lawyer", "q": owner_id}).json()["data"]["items"] == []
    assert admin.get(f"{BASE}/users?limit=1").json()["data"]["has_more"]
    assert admin.patch(f"{BASE}/users/{owner_id}", json={"role": "admin"}).status_code == 404


def test_consultation_assignment_filter_and_provider_write_csrf(app, make_client):
    owner, owner_headers, _ = account(make_client, "owner", app)
    admin, headers, _ = account(make_client, "administrator", app, "admin")
    _, _, professional_id = professional(make_client, app, "lawyer")
    assigned_id, unassigned_id = submit(owner, owner_headers), submit(owner, owner_headers)
    assert assign(admin, headers, assigned_id, professional_id).status_code == 200
    url = f"{BASE}/consultations"
    for filter_value, expected in (("assigned", assigned_id), ("unassigned", unassigned_id)):
        response = admin.get(url, params={"assignment": filter_value})
        assert [row["id"] for row in response.json()["data"]["items"]] == [expected]
    assert admin.get(url, params={"assignment": "invalid"}).status_code == 422
    body = {
        "name": "Fictional Provider", "service_type": "legal", "description": "Fictional test listing",
        "service_area": "Test area", "languages": "English", "contact_method": "", "availability": "",
        "verification_source": "https://example.com/test", "verification_method": "Source review",
        "verification_status": "SOURCE_CHECKED", "last_verified": "2026-12-11",
    }
    assert admin.post(f"{BASE}/providers", json=body, headers={"X-CSRF-Token": "1"}).status_code == 403
    assert admin.post(f"{BASE}/providers", json={**body, "last_verified": "2026-02-31"}, headers=headers).status_code == 422
    result = admin.post(f"{BASE}/providers", json=body, headers=headers)
    assert result.status_code == 201, result.text
    provider_id = result.json()["data"]["id"]
    assert admin.patch(f"{BASE}/providers/{provider_id}", headers=headers, json=body).status_code == 200
