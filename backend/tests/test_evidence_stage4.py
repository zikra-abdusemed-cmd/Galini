from concurrent.futures import ThreadPoolExecutor
import hashlib
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateTable

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.models import EvidenceRecord
from app.core.security import decrypt_bytes, encrypt_bytes
from app.main import app
from app.modules.evidence.audit import AuditEventType, verify_audit_chain
from app.modules.evidence.checkpoints import write_checkpoint
from app.modules.evidence.metadata import open_metadata
from app.modules.evidence.storage import (
    blob_path,
    CustodyEventRow,
    CustodyWriteLock,
    PendingFileDeletion,
    migrate_evidence,
    read_events,
    retry_file_deletions,
)

VAULT = "/api/v1/evidence"
PASSWORD = "fictional-stage4-password"


def account(name):
    client = TestClient(app)
    response = client.post(
        "/api/v1/auth/register",
        json={"email": f"{name}-{uuid4().hex}@example.com", "password": PASSWORD},
    )
    assert response.status_code == 200
    data = response.json()["data"]
    from app.core.auth import User
    with app.state.session_factory() as db:
        db.get(User, data["id"]).verified = True
        db.commit()
    return client, data["id"], {"X-CSRF-Token": data["csrf_token"]}


def create(client, headers, category, file=None, **fields):
    response = client.post(
        VAULT, data={"title": "Fictional record", "category": category, **fields},
        headers=headers, files={"file": file} if file else None,
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


def reauthenticate(client, headers):
    response = client.post(
        "/api/v1/auth/reauthenticate", json={"password": PASSWORD}, headers=headers,
    )
    assert response.status_code == 200


@pytest.mark.parametrize(("category", "file"), [
    ("screenshot", ("test.png", b"\x89PNG\r\n\x1a\n", "image/png")),
    ("image", ("test.gif", b"GIF89a", "image/gif")),
    ("message", ("test.csv", b"test,message\n", "text/csv")),
    ("email", ("test.eml", b"From: sender@example.com\r\n\r\nTest", "message/rfc822")),
    ("audio", ("test.wav", b"RIFF\x00\x00\x00\x00WAVE", "audio/wav")),
    ("video", ("test.mov", b"\x00\x00\x00\x0cftypqt  ", "video/quicktime")),
    ("url", None),
    ("account", None),
    ("note", None),
    ("physical-reference", None),
])
def test_categories_metadata_and_ciphertext(client, category, file):
    browser, _, headers = account(f"stage4-{category}")
    fields = {
        "notes": "Fictional private notes",
        "description": "Fictional incident description",
        "source_reference": "Fictional reference",
        "source_url": "https://example.com/fictional",
        "user_provided_date": "2025-01-15",
    }
    created = create(browser, headers, category, file, **fields)
    uri = f"{VAULT}/{created['id']}"
    assert created["category"] == category
    with SessionLocal() as db:
        record = db.get(EvidenceRecord, created["id"])
        for value in [*fields.values(), created["title"]]:
            assert value not in record.encrypted_metadata
        assert (record.title, record.notes, record.source_url, record.user_provided_date) == ("", "", None, None)
        assert record.original_filename is None
        assert bool(record.stored_filename) is bool(file)
    detail = browser.get(uri).json()["data"]
    assert {key: detail[key] for key in fields} == fields
    assert detail["uploaded_at"].endswith("+00:00")
    history = browser.get(f"{uri}/history").json()["data"]
    assert history["custody_established"] is bool(file)
    assert history["audit_verification"]["valid"]
    assert history["user_reported_incident_date"] == fields["user_provided_date"]
    if file:
        assert browser.get(f"{uri}/download").status_code == 403
        reauthenticate(browser, headers)
        downloaded = browser.get(f"{uri}/download")
        assert downloaded.status_code == 200 and downloaded.content == file[1]
        assert downloaded.headers["cache-control"] == "no-store"


def test_legacy_schema_backfills_metadata_and_keeps_ciphertext(client, tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'legacy.db'}")
    legacy_ddl = str(CreateTable(EvidenceRecord.__table__).compile(engine))
    assert "\tencrypted_metadata TEXT, " in legacy_ddl
    original = b"Fictional old uploaded bytes"
    legacy_ciphertext = encrypt_bytes(original)
    with engine.begin() as connection:
        connection.execute(text(legacy_ddl.replace("\tencrypted_metadata TEXT, ", "")))
        connection.execute(text("""
            INSERT INTO evidence_records
                (id, user_id, category, title, notes, source_url, original_filename,
                 stored_filename, user_provided_date, hash_algorithm, created_at, updated_at)
            VALUES (:id, :owner, 'message', 'Fictional old title', 'Fictional old notes',
                    'https://example.com', 'old.txt', :blob, '2025-01-01', 'SHA-256',
                    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        """), {"id": "legacy-id", "owner": "legacy-owner", "blob": "a" * 32 + ".bin"})
    CustodyWriteLock.__table__.create(engine)
    blob = tmp_path / ("a" * 32 + ".bin")
    blob.write_bytes(legacy_ciphertext)
    migrate_evidence(engine)
    migrate_evidence(engine)
    assert "encrypted_metadata" in {col["name"] for col in inspect(engine).get_columns("evidence_records")}
    with Session(engine) as db:
        row = db.get(EvidenceRecord, "legacy-id")
        assert open_metadata(row)["title"] == "Fictional old title"
        assert open_metadata(row)["original_filename"] == "old.txt"
        assert row.notes == "" and row.source_url is None
        assert row.stored_filename == blob.name
    assert blob.read_bytes() == legacy_ciphertext
    assert decrypt_bytes(blob.read_bytes()) == original
    engine.dispose()


def test_custody_access_retention_and_deletion(client):
    owner, owner_id, headers = account("stage4-owner")
    other, other_id, other_headers = account("stage4-other")
    contents = b"Fictional file"
    record = create(owner, headers, "message", ("test.txt", contents, "text/plain"))
    path = f"{VAULT}/{record['id']}"
    assert TestClient(app).get(f"{path}/history").status_code == 401
    assert other.get(f"{path}/history").status_code == 404
    reauthenticate(other, other_headers)
    assert other.get(f"{path}/download").status_code == 404
    assert other.patch(
        f"{path}/retention", json={"retain_until": None}, headers=other_headers,
    ).status_code == 404
    reauthenticate(owner, headers)
    assert owner.patch(f"{path}/retention", json={"retain_until": None}).status_code == 403
    assert owner.patch(
        f"{path}/retention", json={"retain_until": "2030-01-01"}, headers=headers,
    ).status_code == 200
    assert owner.get(path).json()["data"]["retain_until"] == "2030-01-01"
    assert owner.post(
        f"{path}/verify", files={"file": ("test.txt", contents, "text/plain")}, headers=headers,
    ).status_code == 200
    assert owner.get(f"{path}/download").content == contents
    assert owner.get(f"{VAULT}/export/manifest").status_code == 200
    assert owner.post("/api/v1/privacy/pin", json={"pin": "2468"}, headers=headers).status_code == 200
    assert owner.post("/api/v1/privacy/lock", headers=headers).status_code == 200
    assert owner.get(f"{path}/history").status_code == 423
    assert owner.post(
        "/api/v1/privacy/unlock", json={"pin": "2468"}, headers=headers,
    ).status_code == 200
    with SessionLocal() as db:
        filename = db.get(EvidenceRecord, record["id"]).stored_filename
    assert owner.delete(path, headers=headers).status_code == 200
    assert not (Path(get_settings().upload_dir) / filename).exists()
    assert owner.get(f"{path}/history").status_code == 404
    with SessionLocal() as db:
        assert db.get(PendingFileDeletion, filename) is None
        events = read_events(db, owner_id)
        assert verify_audit_chain(events).valid
        assert {event.event_type for event in events} == set(AuditEventType)
        assert {event.actor_reference for event in events} == {owner_id}
        assert {event.evidence_id for event in read_events(db, other_id)} == {"unavailable"}


def test_authenticated_checkpoints_and_persistent_tamper_detection(client, tmp_path, monkeypatch):
    browser, owner, headers = account("stage4-checkpoint")
    record = create(browser, headers, "note")
    other_browser, other_owner, other_headers = account("stage4-checkpoint-other")
    other_record = create(other_browser, other_headers, "note")
    key = bytes(range(32))
    monkeypatch.setenv("EVIDENCE_CHECKPOINT_DIR", str(tmp_path))
    monkeypatch.setenv("EVIDENCE_AUDIT_INTEGRITY_KEY", key.hex())
    with SessionLocal() as db:
        write_checkpoint(tmp_path, owner, read_events(db, owner), key)
    history_path = f"{VAULT}/{record['id']}/history"
    status = browser.get(history_path).json()["data"]
    assert status["checkpoint_sequence"] == 1
    assert status["audit_verification"]["checkpoint_verified"] is True
    owner_checkpoint = tmp_path / f"{hashlib.sha256(owner.encode()).hexdigest()}.json"
    other_checkpoint = tmp_path / f"{hashlib.sha256(other_owner.encode()).hexdigest()}.json"
    other_checkpoint.write_bytes(owner_checkpoint.read_bytes())
    assert other_browser.get(
        f"{VAULT}/{other_record['id']}/history"
    ).json()["data"]["audit_verification"]["checkpoint_verified"] is False
    with SessionLocal() as db:
        first = db.get(CustodyEventRow, (owner, 1))
        first.event_hash = "1" * 64
        db.commit()
        with pytest.raises(ValueError):
            write_checkpoint(tmp_path, owner, read_events(db, owner), key)
    status = browser.get(history_path).json()["data"]["audit_verification"]
    assert status["valid"] is False and status["checkpoint_verified"] is False


def test_concurrent_evidence_writes_keep_one_ordered_chain(client):
    browser, owner, headers = account("stage4-concurrent")
    cookies = dict(browser.cookies)

    def write(index):
        worker = TestClient(app, cookies=cookies)
        return create(worker, headers, "note", notes=f"Fictional concurrent record {index}")

    with ThreadPoolExecutor(max_workers=4) as pool:
        records = list(pool.map(write, range(8)))
    with SessionLocal() as db:
        events = read_events(db, owner)
        assert verify_audit_chain(events).valid
        assert [event.sequence_number for event in events] == list(range(1, 9))
        assert {event.evidence_id for event in events} == {record["id"] for record in records}
        assert len(db.scalars(select(EvidenceRecord).where(EvidenceRecord.user_id == owner)).all()) == 8


def test_deleted_file_is_retried_after_storage_failure(client, monkeypatch):
    browser, _, headers = account("stage4-delete-retry")
    record = create(browser, headers, "message", ("test.txt", b"Fictional bytes", "text/plain"))
    with SessionLocal() as db:
        filename = db.get(EvidenceRecord, record["id"]).stored_filename
    path = blob_path(filename)
    unlink = Path.unlink

    def deny_once(candidate, *args, **kwargs):
        if candidate == path:
            raise PermissionError("Simulated file lock")
        return unlink(candidate, *args, **kwargs)

    reauthenticate(browser, headers)
    with monkeypatch.context() as patch:
        patch.setattr(Path, "unlink", deny_once)
        deleted = browser.delete(f"{VAULT}/{record['id']}", headers=headers)
    assert deleted.json()["data"]["file_cleanup_pending"] is True
    assert path.exists()
    assert browser.get(f"{VAULT}/{record['id']}/download").status_code == 404
    with SessionLocal() as db:
        assert db.get(PendingFileDeletion, filename) is not None
        retry_file_deletions(db)
        assert db.get(PendingFileDeletion, filename) is None
    assert not path.exists()


def test_failed_create_rolls_back_record_and_custody_events(client, monkeypatch):
    browser, owner_id, headers = account("stage4-rollback")
    directory = Path(get_settings().upload_dir)
    before = set(directory.iterdir())

    def fail_audit(*args, **kwargs):
        raise RuntimeError("Simulated audit write failure")

    monkeypatch.setattr("app.modules.evidence.router.append_audit", fail_audit)
    without_exceptions = TestClient(app, cookies=dict(browser.cookies), raise_server_exceptions=False)
    response = without_exceptions.post(
        VAULT, headers=headers, data={"title": "Fictional rollback", "category": "message"},
        files={"file": ("rollback.txt", b"Fictional rollback bytes", "text/plain")},
    )
    assert response.status_code == 500
    with SessionLocal() as db:
        assert read_events(db, owner_id) == []
        assert db.scalar(select(EvidenceRecord).where(EvidenceRecord.user_id == owner_id)) is None
    assert set(directory.iterdir()) == before
