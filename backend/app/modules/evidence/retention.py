"""Preview and apply user-selected Vault expiry dates from a local command."""

import argparse
from datetime import UTC, date, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session
from cryptography.fernet import InvalidToken

from app.core.database import SessionLocal
from app.core.models import EvidenceRecord

from .metadata import open_metadata
from .storage import PendingFileDeletion, lock_vault, queue_record_deletion, retry_file_deletions


def process_retention(db: Session, today: date, *, apply: bool = False) -> tuple[int, int, int]:
    if apply:
        lock_vault(db)
    expired = unreadable = 0
    rows = db.scalars(select(EvidenceRecord).execution_options(yield_per=100))
    for batch in rows.partitions():
        for record in batch:
            try:
                value = open_metadata(record).get("retain_until")
                deadline = date.fromisoformat(value) if value is not None else None
            except (ValueError, TypeError, KeyError, AttributeError, InvalidToken):
                unreadable += 1
                continue
            # The chosen day is inclusive. Expiry starts the following UTC day.
            if deadline is None or deadline >= today:
                continue
            expired += 1
            if apply:
                queue_record_deletion(db, record, expired=True)
    if apply:
        db.commit()
        retry_file_deletions(db)
    pending = db.scalar(select(func.count()).select_from(PendingFileDeletion))
    return expired, unreadable, pending


def main() -> int:
    parser = argparse.ArgumentParser(description="Preview or apply Vault retention expiry")
    parser.add_argument("--apply", action="store_true", help="Delete expired records and retry pending file removal")
    options = parser.parse_args()
    with SessionLocal() as db:
        expired, unreadable, pending = process_retention(db, datetime.now(UTC).date(), apply=options.apply)
    label = "Expired records removed" if options.apply else "Expired records eligible for removal"
    print(f"{label}: {expired}. Unreadable records skipped: {unreadable}. Pending file removals: {pending}.")
    return int(options.apply and bool(unreadable or pending))


if __name__ == "__main__":
    raise SystemExit(main())
