from dataclasses import fields, replace
from datetime import timezone
import inspect

import pytest

from app.modules.evidence.audit import (
    GENESIS_HASH,
    AuditEvent,
    AuditEventType,
    AuditLog,
    OperationResult,
    create_checkpoint,
    verify_audit_chain,
)
from app.modules.evidence.custody import build_chain_of_custody


INTEGRITY_KEY = b"synthetic-checkpoint-integrity-key-32-bytes"


def make_log(count=3):
    log = AuditLog()
    types = [
        AuditEventType.EVIDENCE_CREATED,
        AuditEventType.UPLOAD,
        AuditEventType.VERIFICATION,
        AuditEventType.EXPORT,
    ]
    for index in range(count):
        log.record(
            evidence_id="evidence-001",
            actor_reference="actor-123",
            event_type=types[index % len(types)],
            operation_result=OperationResult.SUCCESS,
        )
    return log


def test_valid_audit_chain_and_authenticated_checkpoint():
    log = make_log()
    checkpoint = create_checkpoint(log.events, INTEGRITY_KEY)
    result = verify_audit_chain(
        log.events,
        checkpoint=checkpoint,
        integrity_key=INTEGRITY_KEY,
    )

    assert result.valid
    assert result.verified_events == 3
    assert result.checkpoint_verified
    assert all(event.system_recorded_at_utc.tzinfo == timezone.utc for event in log.events)


def test_modified_entry_is_detected():
    events = list(make_log().events)
    events[1] = replace(events[1], actor_reference="other-actor")

    result = verify_audit_chain(events)
    assert not result.valid
    assert "event_hash_mismatch" in result.errors


def test_deleted_entry_is_detected():
    events = list(make_log().events)
    del events[1]

    result = verify_audit_chain(events)
    assert not result.valid
    assert "sequence_mismatch" in result.errors
    assert "previous_hash_mismatch" in result.errors


def test_reordered_entries_are_detected():
    events = list(make_log().events)
    events[0], events[1] = events[1], events[0]

    result = verify_audit_chain(events)
    assert not result.valid
    assert "sequence_mismatch" in result.errors
    assert "previous_hash_mismatch" in result.errors


def test_inserted_entry_is_detected():
    events = list(make_log().events)
    inserted = AuditEvent.create(
        evidence_id="evidence-001",
        actor_reference="actor-123",
        event_type=AuditEventType.ACCESS,
        operation_result=OperationResult.SUCCESS,
        sequence_number=99,
        previous_event_hash=GENESIS_HASH,
    )
    events.insert(1, inserted)

    result = verify_audit_chain(events)
    assert not result.valid
    assert "sequence_mismatch" in result.errors
    assert "previous_hash_mismatch" in result.errors


def test_modified_checkpoint_authentication_is_detected():
    log = make_log()
    checkpoint = create_checkpoint(log.events, INTEGRITY_KEY)
    modified = replace(checkpoint, head_hash="f" * 64)

    result = verify_audit_chain(
        log.events,
        checkpoint=modified,
        integrity_key=INTEGRITY_KEY,
    )
    assert not result.valid
    assert not result.checkpoint_verified
    assert "checkpoint_authentication_failed" in result.errors


def test_incorrect_integrity_key_is_detected():
    log = make_log()
    checkpoint = create_checkpoint(log.events, INTEGRITY_KEY)

    result = verify_audit_chain(
        log.events,
        checkpoint=checkpoint,
        integrity_key=b"different-integrity-key-32-bytes!!",
    )
    assert not result.valid
    assert "checkpoint_authentication_failed" in result.errors


def test_truncation_against_trusted_checkpoint_is_detected():
    log = make_log()
    checkpoint = create_checkpoint(log.events, INTEGRITY_KEY)

    result = verify_audit_chain(
        log.events[:-1],
        checkpoint=checkpoint,
        integrity_key=INTEGRITY_KEY,
    )
    assert not result.valid
    assert "checkpoint_ahead_of_log" in result.errors


def test_trusted_checkpoint_detects_rewritten_chain():
    original_events = make_log().events
    checkpoint = create_checkpoint(original_events, INTEGRITY_KEY)
    rewritten = []
    previous_hash = GENESIS_HASH

    for index, event in enumerate(original_events):
        candidate = replace(
            event,
            actor_reference="rewritten-actor" if index == 0 else event.actor_reference,
            previous_event_hash=previous_hash,
            current_event_hash="",
        )
        candidate = replace(candidate, current_event_hash=candidate.expected_hash())
        rewritten.append(candidate)
        previous_hash = candidate.current_event_hash

    assert verify_audit_chain(rewritten).valid
    anchored_result = verify_audit_chain(
        rewritten,
        checkpoint=checkpoint,
        integrity_key=INTEGRITY_KEY,
    )
    assert not anchored_result.valid
    assert "checkpoint_head_mismatch" in anchored_result.errors


def test_checkpoint_requires_at_least_32_byte_key():
    with pytest.raises(ValueError, match="at least 32 bytes"):
        create_checkpoint(make_log().events, b"too-short")


def test_chain_of_custody_starts_at_successful_upload():
    log = AuditLog()
    created = log.record(
        evidence_id="evidence-001",
        actor_reference="actor-123",
        event_type=AuditEventType.EVIDENCE_CREATED,
        operation_result=OperationResult.SUCCESS,
    )
    without_upload = build_chain_of_custody(
        "evidence-001",
        log.events,
        user_reported_incident_date="2026-10-12",
    )

    assert not without_upload.custody_established
    assert without_upload.audit_verification.valid
    assert without_upload.custody_start_system_recorded_at_utc is None
    assert without_upload.user_reported_incident_date == "2026-10-12"

    uploaded = log.record(
        evidence_id="evidence-001",
        actor_reference="actor-123",
        event_type=AuditEventType.UPLOAD,
        operation_result=OperationResult.SUCCESS,
    )
    history = build_chain_of_custody(
        "evidence-001",
        log.events,
        user_reported_incident_date="2026-10-12",
    )

    assert history.custody_established
    assert history.audit_verification.valid
    assert history.custody_start_system_recorded_at_utc == uploaded.system_recorded_at_utc
    assert history.custody_start_system_recorded_at_utc != created.system_recorded_at_utc
    assert history.events[0].system_recorded_at_utc == created.system_recorded_at_utc


def test_failed_upload_does_not_establish_custody():
    log = AuditLog()
    log.record(
        evidence_id="evidence-001",
        actor_reference="actor-123",
        event_type=AuditEventType.UPLOAD,
        operation_result=OperationResult.FAILURE,
    )

    history = build_chain_of_custody("evidence-001", log.events)
    assert not history.custody_established
    assert history.custody_start_system_recorded_at_utc is None


def test_audit_event_schema_excludes_sensitive_payload_fields():
    event_fields = {field.name for field in fields(AuditEvent)}
    record_parameters = set(inspect.signature(AuditLog.record).parameters)

    assert event_fields == {
        "event_id",
        "evidence_id",
        "actor_reference",
        "event_type",
        "system_recorded_at_utc",
        "operation_result",
        "sequence_number",
        "previous_event_hash",
        "current_event_hash",
    }
    assert not record_parameters.intersection(
        {"description", "file_content", "password", "encryption_key"}
    )
    with pytest.raises(ValueError, match="opaque identifier"):
        AuditLog().record(
            evidence_id="incident details that should not be logged",
            actor_reference="actor-123",
            event_type=AuditEventType.ACCESS,
            operation_result=OperationResult.SUCCESS,
        )


def test_event_categories_cover_required_evidence_operations():
    assert {event.value for event in AuditEventType} == {
        "evidence_created",
        "upload",
        "access",
        "verification",
        "failed_access",
        "download",
        "export",
        "retention_change",
        "deletion",
    }

