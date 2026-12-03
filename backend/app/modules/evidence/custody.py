"""Evidence-specific chain-of-custody history projections."""

from dataclasses import dataclass
from datetime import datetime
import re

from .audit import (
    AuditCheckpoint,
    AuditEvent,
    AuditEventType,
    AuditVerificationResult,
    OperationResult,
    verify_audit_chain,
)


_REFERENCE_PATTERN = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")


@dataclass(frozen=True)
class CustodyHistoryEntry:
    event_id: str
    event_type: AuditEventType
    actor_reference: str
    operation_result: OperationResult
    sequence_number: int
    system_recorded_at_utc: datetime


@dataclass(frozen=True)
class ChainOfCustodyHistory:
    evidence_id: str
    user_reported_incident_date: str | None
    audit_verification: AuditVerificationResult
    custody_established: bool
    custody_start_system_recorded_at_utc: datetime | None
    events: tuple[CustodyHistoryEntry, ...]


def build_chain_of_custody(
    evidence_id: str,
    events: tuple[AuditEvent, ...] | list[AuditEvent],
    *,
    user_reported_incident_date: str | None = None,
    checkpoint: AuditCheckpoint | None = None,
    integrity_key: bytes | None = None,
) -> ChainOfCustodyHistory:
    """Project one evidence record's history and expose its audit verification status."""
    if not isinstance(evidence_id, str) or not _REFERENCE_PATTERN.fullmatch(evidence_id):
        raise ValueError("evidence_id must be an opaque identifier")

    audit_verification = verify_audit_chain(
        events,
        checkpoint=checkpoint,
        integrity_key=integrity_key,
    )
    evidence_events = tuple(event for event in events if event.evidence_id == evidence_id)
    entries = tuple(
        CustodyHistoryEntry(
            event_id=event.event_id,
            event_type=event.event_type,
            actor_reference=event.actor_reference,
            operation_result=event.operation_result,
            sequence_number=event.sequence_number,
            system_recorded_at_utc=event.system_recorded_at_utc,
        )
        for event in evidence_events
    )
    upload_events = (
        event
        for event in evidence_events
        if event.event_type is AuditEventType.UPLOAD
        and event.operation_result is OperationResult.SUCCESS
    )
    first_upload = min(upload_events, key=lambda event: event.sequence_number, default=None)

    return ChainOfCustodyHistory(
        evidence_id=evidence_id,
        user_reported_incident_date=user_reported_incident_date,
        audit_verification=audit_verification,
        custody_established=first_upload is not None,
        custody_start_system_recorded_at_utc=(
            first_upload.system_recorded_at_utc if first_upload else None
        ),
        events=entries,
    )
