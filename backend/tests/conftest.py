"""Test fixtures: an isolated app + DB per test, and one cookie-jar client per demo persona."""
from __future__ import annotations

import os

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

ORIGIN = "http://localhost:3000"
CSRF = {"x-galini-csrf": "1"}


class FakeTranslator:
    """Stands in for the LLM in tests. Records exactly what would have been sent to a provider."""

    def __init__(self, fail: bool = False) -> None:
        self.calls: list[tuple[str, str]] = []
        self.fail = fail

    async def translate(self, text: str, target: str) -> str:
        from app.modules.chat.translate import TranslationError

        self.calls.append((text, target))
        if self.fail:
            raise TranslationError("boom")
        return f"[{target}] {text}"


@pytest.fixture(autouse=True)
def reset_legacy_global_app(tmp_path):
    """Keep legacy tests that import app.main.app isolated from one another.

    New tests should use the app fixture below. This compatibility reset prevents the
    historical module-level SQLite app and upload directory from leaking state.
    """
    from app.core.database import Base
    from app.main import app as global_app

    engine = global_app.state.session_factory.kw["bind"]
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    from app.modules.evidence.storage import CustodyWriteLock
    with global_app.state.session_factory() as db:
        db.add(CustodyWriteLock(id=1))
        db.commit()
    upload_dir = global_app.state.settings.upload_dir
    from pathlib import Path
    directory = Path(upload_dir)
    if directory.exists():
        for item in directory.iterdir():
            if item.is_file():
                item.unlink()
    yield


@pytest.fixture()
def translator():
    return FakeTranslator()


@pytest.fixture()
def app(tmp_path, translator):
    settings = Settings(
        env="dev",
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        chat_key=os.urandom(32),
        demo_auth=True,
        allowed_origins=(ORIGIN,),
        idle_timeout_minutes=30,
        absolute_session_hours=12,
    )
    return create_app(settings, translator=translator)


@pytest.fixture()
def client(app):
    with TestClient(app, base_url="http://testserver", headers={"origin": ORIGIN}) as c:
        yield c


@pytest.fixture()
def make_client(app):
    """Factory: make_client('usr_demo_lawyer') -> signed-in TestClient with its own cookie jar."""
    clients: list[TestClient] = []

    def _make(persona_id: str | None = None) -> TestClient:
        c = TestClient(app, base_url="http://testserver", headers={"origin": ORIGIN})
        if clients:
            # Share ONE event loop across clients, like production. Separate loops would make the
            # in-process Hub deliver across loops and delay WebSocket events (test artefact only).
            c.portal = clients[0].portal
        else:
            c.__enter__()  # starts the loop and runs the lifespan (demo seed) once
        clients.append(c)
        if persona_id:
            r = c.post("/api/v1/auth/demo/login", json={"persona_id": persona_id}, headers=CSRF)
            assert r.status_code == 200, r.text
        return c

    yield _make
    if clients:
        clients[0].__exit__(None, None, None)


@pytest.fixture()
def survivor(make_client):
    return make_client("usr_demo_survivor")


@pytest.fixture()
def survivor2(make_client):
    return make_client("usr_demo_survivor2")


@pytest.fixture()
def lawyer(make_client):
    return make_client("usr_demo_lawyer")


@pytest.fixture()
def counselor(make_client):
    return make_client("usr_demo_counselor")


def post(c, url, **json):
    return c.post(url, json=json, headers=CSRF)


def start(c, pro="usr_demo_lawyer", consent=True):
    return post(c, "/api/v1/chat/conversations", professional_id=pro, consent=consent)


@pytest.fixture()
def active_conv(survivor, lawyer):
    """A conversation already accepted by the lawyer. Returns its id."""
    cid = start(survivor).json()["data"]["id"]
    assert post(lawyer, f"/api/v1/chat/conversations/{cid}/respond", action="accept").status_code == 200
    return cid
