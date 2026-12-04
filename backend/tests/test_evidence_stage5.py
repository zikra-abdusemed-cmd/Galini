import json
from datetime import date
from hashlib import sha256
from io import BytesIO
from pathlib import PurePosixPath
from zipfile import ZipFile

from fastapi.testclient import TestClient
from reportlab import rl_config

from app.core.database import SessionLocal
from app.core.models import EvidenceRecord
from app.core.security import encrypt_bytes
from app.main import app
from app.modules.evidence.audit import AuditEventType, OperationResult, verify_audit_chain
from app.modules.evidence.checkpoints import write_checkpoint
from app.modules.evidence.metadata import open_metadata, seal_metadata
from app.modules.evidence.retention import process_retention
from app.modules.evidence.storage import PendingFileDeletion, RETENTION_ACTOR, blob_path, read_events
from tests.test_evidence_stage4 import VAULT, account, create, reauthenticate


def export(client, headers, records, format="zip"):
    return client.post(
        f"{VAULT}/export/{format}", json={"evidence_ids": [record["id"] for record in records]},
        headers=headers,
    )


def test_zip_contains_verified_originals_manifest_report_and_text(client, tmp_path, monkeypatch):
    browser, owner, headers = account("stage5-zip")
    original = b"Fictional original\r\nUnchanged bytes\n"
    first = create(
        browser, headers, "message", ("example.txt", original, "text/plain"),
        source_reference="Fictional source", user_provided_date="2025-01-07",
    )
    second = create(browser, headers, "note", notes="Fictional text record")
    third = create(browser, headers, "message", ("example.txt", b"Different original", "text/plain"))
    with SessionLocal() as db:
        row = db.get(EvidenceRecord, third["id"])
        metadata = open_metadata(row)
        metadata["original_filename"] = "../../example.txt"
        seal_metadata(row, metadata)
        db.commit()
        key = bytes(range(32))
        monkeypatch.setenv("EVIDENCE_CHECKPOINT_DIR", str(tmp_path))
        monkeypatch.setenv("EVIDENCE_AUDIT_INTEGRITY_KEY", key.hex())
        write_checkpoint(tmp_path, owner, read_events(db, owner), key)

    reauthenticate(browser, headers)
    response = export(browser, headers, [first, second, third])
    assert response.status_code == 200, response.text[:300]
    assert response.headers["cache-control"] == "no-store"
    with ZipFile(BytesIO(response.content)) as archive:
        paths = archive.namelist()
        assert archive.testzip() is None
        assert len(paths) == len(set(paths))
        assert all(not PurePosixPath(path).is_absolute() and ".." not in path and "\\" not in path for path in paths)
        manifest = json.loads(archive.read("manifest.json"))
        assert manifest["schema_version"] == "1.0"
        assert manifest["exported_at_utc"].endswith("+00:00")
        assert manifest["hash_algorithm"] == "SHA-256"
        assert manifest["audit"] == {"chain_valid": True, "checkpoint_verified": True, "checkpoint_sequence": 5}
        file_item, text_item, third_item = manifest["items"]
        assert file_item["evidence_id"] == first["id"]
        assert file_item["category"] == "message"
        assert file_item["original_filename"] == "example.txt"
        assert file_item["size_bytes"] == len(original)
        assert file_item["mime_type"] == "text/plain"
        assert file_item["sha256"] == sha256(original).hexdigest()
        assert file_item["system_uploaded_at_utc"].endswith("+00:00")
        assert file_item["verification"]["verified_at_utc"].endswith("+00:00")
        assert file_item["verification"]["result"] == "matched"
        assert file_item["user_reported"]["incident_date"] == "2025-01-07"
        assert file_item["user_reported"]["source_reference"] == "Fictional source"
        assert file_item["custody_start_utc"]
        assert [event["event_type"] for event in file_item["custody_events"]] == [
            "evidence_created", "upload", "verification", "export",
        ]
        assert archive.read(file_item["safe_export_filename"]) == original
        assert third_item["original_filename"] == "../../example.txt"
        assert file_item["safe_export_filename"] != third_item["safe_export_filename"]
        assert text_item["sha256"] is None
        assert text_item["verification"]["result"] == "no_original_file"
        assert text_item["system_uploaded_at_utc"] is None
        assert text_item["custody_start_utc"] is None
        assert json.loads(archive.read(text_item["payloads"][0]["path"]))["metadata"]["notes"] == "Fictional text record"
        for item in manifest["items"]:
            for payload in item["payloads"]:
                data = archive.read(payload["path"])
                assert payload["size_bytes"] == len(data)
                assert payload["sha256"] == sha256(data).hexdigest()
        assert archive.read("verification-report.pdf").startswith(b"%PDF-")
        assert b"admissibility" in archive.read("README.txt")


def test_single_pdf_reports_limits_and_no_checkpoint(client, monkeypatch):
    monkeypatch.setattr(rl_config, "pageCompression", 0)
    browser, _, headers = account("stage5-pdf")
    record = create(browser, headers, "note", source_reference="<fictional>")
    reauthenticate(browser, headers)
    response = export(browser, headers, [record], format="pdf")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF-")
    assert record["id"].encode() in response.content
    assert b"No verified checkpoint" in response.content
    assert b"legal admissibility" in response.content
    assert b"fictional" in response.content


def test_corrupted_original_aborts_entire_export_and_is_audited(client):
    browser, owner, headers = account("stage5-corrupt")
    record = create(browser, headers, "message", ("test.txt", b"Fictional bytes", "text/plain"))
    note = create(browser, headers, "note")
    with SessionLocal() as db:
        row = db.get(EvidenceRecord, record["id"])
        blob_path(row.stored_filename).write_bytes(encrypt_bytes(b"Fictional other"))
    reauthenticate(browser, headers)
    response = export(browser, headers, [note, record])
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EXPORT_VERIFICATION_FAILED"
    with SessionLocal() as db:
        events = read_events(db, owner)
        assert verify_audit_chain(events).valid
        assert any(event.event_type is AuditEventType.VERIFICATION
                   and event.operation_result is OperationResult.FAILURE for event in events)
        assert [(event.evidence_id, event.operation_result) for event in events
                if event.event_type is AuditEventType.EXPORT] == [
            (note["id"], OperationResult.FAILURE), (record["id"], OperationResult.FAILURE),
        ]


def test_export_enforces_owner_session_csrf_and_unique_selection(client):
    browser, _, headers = account("stage5-export-owner")
    other, _, other_headers = account("stage5-export-other")
    record = create(browser, headers, "note")
    other_record = create(other, other_headers, "note")
    assert export(TestClient(app), {}, [record]).status_code == 401
    assert export(browser, headers, [record]).json()["error"]["code"] == "REAUTH_REQUIRED"
    reauthenticate(browser, headers)
    assert export(browser, {}, [record]).json()["error"]["code"] == "CSRF_REJECTED"
    assert export(browser, headers, [record, other_record]).status_code == 404
    assert export(browser, headers, [record, record]).status_code == 422
    assert export(browser, headers, []).status_code == 422


def test_retention_is_inclusive_owner_scoped_and_idempotent(client, monkeypatch):
    browser, owner, headers = account("stage5-expiry-owner")
    other, other_owner, other_headers = account("stage5-expiry-other")
    expired = create(browser, headers, "message", ("example.txt", b"Fictional old file", "text/plain"))
    retained = create(other, other_headers, "note")
    no_deadline = create(browser, headers, "note")
    reauthenticate(browser, headers)
    reauthenticate(other, other_headers)
    today = date(2030, 1, 2)
    for user, auth, record, deadline in [
        (browser, headers, expired, "2030-01-01"), (other, other_headers, retained, "2030-01-02"),
    ]:
        response = user.patch(
            f"{VAULT}/{record['id']}/retention", headers=auth, json={"retain_until": deadline},
        )
        assert response.status_code == 200
    with SessionLocal() as db:
        filename = db.get(EvidenceRecord, expired["id"]).stored_filename
        path = blob_path(filename)
        assert process_retention(db, today) == (1, 0, 0)
        assert path.exists()
        unlink = type(path).unlink

        def fail_once(candidate, *args, **kwargs):
            if candidate == path:
                raise PermissionError("Simulated file lock")
            return unlink(candidate, *args, **kwargs)

        with monkeypatch.context() as patch:
            patch.setattr(type(path), "unlink", fail_once)
            assert process_retention(db, today, apply=True) == (1, 0, 1)
        assert db.get(EvidenceRecord, expired["id"]) is None
        assert db.get(EvidenceRecord, retained["id"]) is not None
        assert db.get(EvidenceRecord, no_deadline["id"]) is not None
        assert db.get(PendingFileDeletion, filename) is not None
        assert path.exists()
        assert process_retention(db, today, apply=True) == (0, 0, 0)
        assert not path.exists()
        events = read_events(db, owner)
        assert verify_audit_chain(events).valid
        deleted = [event for event in events if event.event_type is AuditEventType.DELETION]
        assert [(event.evidence_id, event.actor_reference) for event in deleted] == [(expired["id"], RETENTION_ACTOR)]
        assert all(event.event_type is not AuditEventType.DELETION for event in read_events(db, other_owner))


def test_expiry_skips_unreadable_rows_and_preserves_referenced_ciphertext(client):
    browser, _, headers = account("stage5-expiry-reference")
    other, _, other_headers = account("stage5-expiry-reference-other")
    expired = create(browser, headers, "message", ("old.txt", b"Fictional retained bytes", "text/plain"))
    retained = create(other, other_headers, "note")
    unreadable = create(browser, headers, "note")
    with SessionLocal() as db:
        old_row = db.get(EvidenceRecord, expired["id"])
        metadata = open_metadata(old_row)
        metadata["retain_until"] = "2030-01-01"
        seal_metadata(old_row, metadata)
        other_row = db.get(EvidenceRecord, retained["id"])
        other_row.stored_filename = old_row.stored_filename
        db.get(EvidenceRecord, unreadable["id"]).encrypted_metadata = "invalid-ciphertext"
        stored = blob_path(old_row.stored_filename)
        db.commit()
        assert process_retention(db, date(2030, 1, 2), apply=True) == (1, 1, 0)
        assert db.get(EvidenceRecord, expired["id"]) is None
        assert db.get(EvidenceRecord, retained["id"]) is not None
        assert db.get(EvidenceRecord, unreadable["id"]) is not None
        assert stored.exists()
