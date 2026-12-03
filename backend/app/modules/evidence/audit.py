"""Tamper-evident audit events and externally checkpointed hash chains."""

from dataclasses import dataclass, replace
from datetime import datetime, timezone
from enum import Enum
import hmac
import json
import re
import uuid

from .hashing import sha256_bytes


GENESIS_HASH = "0" * 64
AUDIT_HASH_ALGORITHM = "SHA-256"
CHECKPOINT_ALGORITHM = "HMAC-SHA-256"
MIN_INTEGRITY_KEY_BYTES = 32
_REFERENCE_PATTERN = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")


class AuditEventType(str, Enum):
    EVIDENCE_CREATED = "evidence_created"
    UPLOAD = "upload"
    ACCESS = "access"
    VERIFICATION = "verification"
    FAILED_ACCESS = "failed_access"
    DOWNLOAD = "download"
    EXPORT = "export"
    RETENTION_CHANGE = "retention_change"
    DELETION = "deletion"


class OperationResult(str, Enum):
    SUCCESS = "success"
    FAILURE = "failure"


def _utc_timestamp(timestamp: datetime) -> str:
    if timestamp.tzinfo is None or timestamp.utcoffset() is None:
        raise ValueError("Audit timestamps must be timezone-aware")
    return timestamp.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def _canonical_json(value: dict[str, object]) -> bytes:
    return json.dumps(
        value,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=True,
        allow_nan=False,
    ).encode("utf-8")


def _validate_reference(value: str, field_name: str) -> None:
    if not isinstance(value, str) or not _REFERENCE_PATTERN.fullmatch(value):
        raise ValueError(f"{field_name} must be an opaque identifier")


@dataclass(frozen=True)
class AuditEvent:
    event_id: str
    evidence_id: str
    actor_reference: str
    event_type: AuditEventType
    system_recorded_at_utc: datetime
    operation_result: OperationResult
    sequence_number: int
    previous_event_hash: str
    current_event_hash: str

    def hash_payload(self) -> dict[str, object]:
        """Return the exact event fields covered by the SHA-256 chain."""
        return {
            "actor_reference": self.actor_reference,
            "evidence_id": self.evidence_id,
            "event_id": self.event_id,
            "event_type": self.event_type.value,
            "operation_result": self.operation_result.value,
            "previous_event_hash": self.previous_event_hash,
            "sequence_number": self.sequence_number,
            "system_recorded_at_utc": _utc_timestamp(self.system_recorded_at_utc),
        }

    def expected_hash(self) -> str:
        return sha256_bytes(_canonical_json(self.hash_payload()))

    @classmethod
    def create(
        cls,
        *,
        evidence_id: str,
        actor_reference: str,
        event_type: AuditEventType,
        operation_result: OperationResult,
        sequence_number: int,
        previous_event_hash: str,
    ) -> "AuditEvent":
        _validate_reference(evidence_id, "evidence_id")
        _validate_reference(actor_reference, "actor_reference")
        if sequence_number <= 0:
            raise ValueError("sequence_number must be positive")

        event = cls(
            event_id=str(uuid.uuid4()),
            evidence_id=evidence_id,
            actor_reference=actor_reference,
            event_type=event_type,
            system_recorded_at_utc=datetime.now(timezone.utc),
            operation_result=operation_result,
            sequence_number=sequence_number,
            previous_event_hash=previous_event_hash,
            current_event_hash="",
        )
        return replace(event, current_event_hash=event.expected_hash())


@dataclass(frozen=True)
class AuditCheckpoint:
    sequence_number: int
    head_hash: str
    created_at_utc: datetime
    authentication_tag: str

    def signed_payload(self) -> dict[str, object]:
        return {
            "created_at_utc": _utc_timestamp(self.created_at_utc),
            "head_hash": self.head_hash,
            "sequence_number": self.sequence_number,
        }


@dataclass(frozen=True)
class AuditVerificationResult:
    valid: bool
    errors: tuple[str, ...]
    verified_events: int
    checkpoint_verified: bool | None


def _validate_integrity_key(integrity_key: bytes) -> None:
    if not isinstance(integrity_key, bytes) or len(integrity_key) < MIN_INTEGRITY_KEY_BYTES:
        raise ValueError("Integrity key must contain at least 32 bytes")


def _checkpoint_tag(checkpoint: AuditCheckpoint, integrity_key: bytes) -> str:
    _validate_integrity_key(integrity_key)
    return hmac.digest(
        integrity_key,
        _canonical_json(checkpoint.signed_payload()),
        "sha256",
    ).hex()


class AuditLog:
    """Append-only in-memory audit service; persistence belongs to integration."""

    def __init__(self) -> None:
        self._events: list[AuditEvent] = []

    @property
    def events(self) -> tuple[AuditEvent, ...]:
        return tuple(self._events)

    def record(
        self,
        *,
        evidence_id: str,
        actor_reference: str,
        event_type: AuditEventType,
        operation_result: OperationResult,
    ) -> AuditEvent:
        previous_hash = self._events[-1].current_event_hash if self._events else GENESIS_HASH
        event = AuditEvent.create(
            evidence_id=evidence_id,
            actor_reference=actor_reference,
            event_type=event_type,
            operation_result=operation_result,
            sequence_number=len(self._events) + 1,
            previous_event_hash=previous_hash,
        )
        self._events.append(event)
        return event


def create_checkpoint(events: tuple[AuditEvent, ...] | list[AuditEvent], integrity_key: bytes) -> AuditCheckpoint:
    """Create an HMAC-authenticated checkpoint for separate trusted storage."""
    _validate_integrity_key(integrity_key)
    result = verify_audit_chain(events)
    if not result.valid:
        raise ValueError("Cannot checkpoint an invalid audit chain")

    checkpoint = AuditCheckpoint(
        sequence_number=len(events),
        head_hash=events[-1].current_event_hash if events else GENESIS_HASH,
        created_at_utc=datetime.now(timezone.utc),
        authentication_tag="",
    )
    return replace(checkpoint, authentication_tag=_checkpoint_tag(checkpoint, integrity_key))


def verify_audit_chain(
    events: tuple[AuditEvent, ...] | list[AuditEvent],
    *,
    checkpoint: AuditCheckpoint | None = None,
    integrity_key: bytes | None = None,
) -> AuditVerificationResult:
    """Verify event sequence/hash linkage and, optionally, a trusted checkpoint."""
    errors: list[str] = []
    seen_ids: set[str] = set()
    expected_previous_hash = GENESIS_HASH
    verified_events = 0

    for expected_sequence, event in enumerate(events, start=1):
        try:
            if event.event_id in seen_ids:
                errors.append("duplicate_event_id")
            seen_ids.add(event.event_id)
        except (AttributeError, TypeError):
            errors.append("invalid_event_id")

        if event.sequence_number != expected_sequence:
            errors.append("sequence_mismatch")
        if event.previous_event_hash != expected_previous_hash:
            errors.append("previous_hash_mismatch")

        try:
            calculated_hash = event.expected_hash()
        except (AttributeError, TypeError, ValueError):
            errors.append("invalid_event")
            break
        if not isinstance(event.current_event_hash, str):
            errors.append("invalid_event_hash")
        elif not hmac.compare_digest(calculated_hash, event.current_event_hash):
            errors.append("event_hash_mismatch")
        else:
            verified_events += 1
        expected_previous_hash = event.current_event_hash

    checkpoint_verified: bool | None = None
    if checkpoint is not None:
        checkpoint_verified = False
        if integrity_key is None:
            errors.append("checkpoint_integrity_key_missing")
        else:
            try:
                _validate_integrity_key(integrity_key)
                expected_tag = _checkpoint_tag(checkpoint, integrity_key)
                if not hmac.compare_digest(expected_tag, checkpoint.authentication_tag):
                    errors.append("checkpoint_authentication_failed")
                elif not isinstance(checkpoint.sequence_number, int) or checkpoint.sequence_number < 0:
                    errors.append("checkpoint_sequence_invalid")
                elif checkpoint.sequence_number > len(events):
                    errors.append("checkpoint_ahead_of_log")
                elif not isinstance(checkpoint.head_hash, str):
                    errors.append("checkpoint_head_invalid")
                else:
                    actual_head = (
                        events[checkpoint.sequence_number - 1].current_event_hash
                        if checkpoint.sequence_number
                        else GENESIS_HASH
                    )
                    if not hmac.compare_digest(actual_head, checkpoint.head_hash):
                        errors.append("checkpoint_head_mismatch")
                    else:
                        checkpoint_verified = True
            except (TypeError, ValueError, AttributeError):
                errors.append("checkpoint_invalid")

    unique_errors = tuple(dict.fromkeys(errors))
    return AuditVerificationResult(
        valid=not unique_errors,
        errors=unique_errors,
        verified_events=verified_events,
        checkpoint_verified=checkpoint_verified,
    )
