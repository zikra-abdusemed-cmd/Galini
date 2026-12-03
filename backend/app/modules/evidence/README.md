# Module B – Cryptographic Evidence Vault

The Vault uses the shared FastAPI session, owner checks and CSRF enforcement. Run the backend using the team setup and run `python -m pytest -q` from `backend/`. The standalone AES-GCM utility remains available for service tests. The API and upgrade use Fernet. Stage 5 uses ReportLab for local PDF generation.

See [the local demo runbook](DEMO.md) for isolated startup, checkpoint setup, browser checks, and deployment gates.

The shared frontend route guard validates sessions against the existing backend `/api/v1/auth/me` endpoint before serving protected routes. The app shell keeps protected content hidden while checking a session or while it is locked. Every evidence API still checks server-side authentication and ownership.

## Database and storage upgrade

Galini uses SQLAlchemy `create_all` for new tables. On startup, the Vault adds the nullable `evidence_records.encrypted_metadata` column to older databases and backfills existing rows in a transaction. It preserves IDs, categories, timestamps, hashes and stored-file references, and clears the legacy plaintext columns after encrypting their values. The additive schema and locking use SQLite and PostgreSQL SQL. Run the first startup with other application instances stopped, a secured backup, and the existing decryption key available. A rollback to older application code requires a secured pre-upgrade backup to recover metadata. Old database pages, WAL files, snapshots and backups may still contain plaintext.

Metadata includes title, notes, incident description, source URL and reference, user-supplied date, display filename and retention date. The encrypted payload binds those values to the owner and evidence ID. Category, storage identifiers, hashes, MIME type, sizes and system timestamps stay queryable in the database. The existing Fernet key and file format remain in use. File bytes are hashed before encryption and verified before download. Keep `EVIDENCE_ENCRYPTION_KEY` outside Git and keep `UPLOAD_DIR` private, outside every public web root. The inherited local-demo fallback generates a key file beside the upload directory. Keep that file private and preserve it for old ciphertext. Backups and key rotation need an operating policy.

With `ENVIRONMENT=production`, Vault startup requires an explicit Fernet-formatted key. Configure the existing key for a deployment that already holds ciphertext. If an earlier deployment used a passphrase or demo fallback, carry forward the corresponding effective Fernet key through a secure migration. Do not replace the key and expect old evidence to decrypt.

## API

Paths below are under `/api/v1/evidence`. Existing list, create, detail, verify, manifest and delete routes retain their response envelopes. Owner-facing metadata fields are returned only after authorization. URLs are stored as data and are never fetched.

| Method and path | Behavior |
| --- | --- |
| `POST /` | Multipart upload or text-only record. Accepts `description`, `source_reference`, `source_url`, `notes`, and `user_provided_date` as optional fields. Categories include screenshots, images, messages, email, audio, video, URLs, accounts, notes and physical references. Uploads use the existing size limit and support PNG, JPEG, GIF, WebP, PDF, text, CSV, JSON, EML, MP3, WAV, M4A, MP4, MOV and ZIP with basic content checks. |
| `GET /{id}/history` | Returns the owned record's events and the owner chain's verification result. A null checkpoint result means no trusted checkpoint was applied. A null custody result means verification failed or was unavailable. Older records have no reconstructed upload event. |
| `GET /{id}/download` | Requires recent password confirmation. Returns the verified original bytes as an attachment with a generic filename. |
| `POST /export/zip` | Requires CSRF and recent password confirmation. Accepts `{"evidence_ids":["<uuid>"]}` with 1–20 distinct owned records and at most 64 MiB total original file bytes. Returns verified originals, per-record JSON snapshots, the v1 manifest, a PDF and instructions. |
| `POST /export/pdf` | Uses the same selection and protections. Verifies available originals before generating a standalone report. |
| `PATCH /{id}/retention` | Requires CSRF and recent password confirmation. Accepts JSON `{"retain_until":"2030-01-01"}` or a null date. Retains the record through the selected UTC day. |
| `DELETE /{id}` | Requires CSRF and recent password confirmation. Removes access and records deletion transactionally. Ciphertext cleanup retries on startup and subsequent file deletions. A `file_cleanup_pending` flag indicates a failed unlink queued for retry. Opaque custody events are retained. |

## Export and expiry

ZIP paths use generated evidence IDs and fixed basenames so repeated or unsafe display filenames cannot overwrite entries. The manifest separates user-reported details from UTC system times and lists SHA-256 hashes of exported payloads. The original file digest was recorded at upload. A text-only record has no original file digest, and its JSON hash refers to the export snapshot. If a selected original is missing, fails decryption, or differs from its recorded hash, the entire ZIP or PDF export fails. The manifest reports audit verification separately from file verification. Selected custody events alone cannot authenticate the full account chain. The PDF renders characters outside its font as Unicode escapes. JSON preserves the original text for independently reviewing those values.

Exports are unencrypted and may contain private material. Store a trusted copy of the manifest separately if independent verification is required. For byte verification, hash an extracted entry and compare it to the SHA-256 value for that path in the manifest. This detects a mismatch with the manifest. It does not authenticate a package whose files and manifest were replaced together.

Evidence writes cap the request body before FastAPI completes parsing, including streamed requests without a length header. The cap is 256 KiB for JSON or form data without multipart and the upload limit plus 256 KiB for multipart. The original file size limit still applies. Configure ingress limits and connection timeouts as well. Listing and custody verification still process the account's full records or chain, and ZIP generation holds data in memory under its export bounds.

From `backend/`, run `python -m app.modules.evidence.retention` to preview expiry counts using the current UTC date. Add `--apply` to remove expired records and retry pending file removal. Before enabling a local schedule, confirm the environment points to the intended database and storage directory. A record is eligible the day after its user-selected UTC retention date. Unset or unreadable dates are skipped. The command records a maintenance actor for expiry and prints aggregate counts. It exits nonzero in apply mode when unreadable records or pending file removals remain.

Expiry and manual deletion remove Vault access and enqueue ciphertext cleanup. They cannot erase backups, exported copies, old database pages, or replicas. Custody events containing opaque references remain in the audit store. No automatic expiry schedule is configured by default.

## Custody and checkpoints

`evidence_custody_events` stores separate ordered chains for each owner. A transaction-held database lock serializes Evidence Vault operations across processes, and the sequence is unique per owner. Changes and their custody events commit together. The existing shared audit events continue alongside custody events. Custody captures creation, uploads, access, verification, downloads, exports, changes to retention and deletion. An authenticated request for an unavailable record is recorded under the requesting account with a generic reference. Requests rejected by shared authentication never receive an actor identity in the Vault.

For checkpoint authentication, configure both `EVIDENCE_CHECKPOINT_DIR` and `EVIDENCE_AUDIT_INTEGRITY_KEY` (a separate random 32-byte key encoded as 64 hex characters). Create the directory on separately protected private storage. Give the app read access and give the operator write access. From `backend/`, the operator runs `python -m app.modules.evidence.checkpoints <owner-uuid>` to create or advance a checkpoint. Existing checkpoints are verified before advance. Preserve checkpoint files independently of database backups and investigate missing references. An interrupted writer may leave a `.lock` file. Remove it only after confirming that the checkpoint writer is stopped.

Without independent checkpoint protection, chain verification detects inconsistent hashes but cannot reliably detect a full rewrite, rollback or truncation. Even with a trusted checkpoint, later events can be truncated down to that checkpoint. The API never writes or returns checkpoint authentication tags. Hashes establish byte agreement with a recorded digest. They cannot establish authenticity, truth, original creation time or court admissibility.

## Team notes

The shared ignore file now covers environment variants, SQLite files and sidecars, common key files, upload directories and `.evidence-private/`. Safe `.env.example` templates remain tracked. Use ignored or external storage for all custom locations. Coordinate PostgreSQL deployment validation, checkpoint operating permissions, and any future shared authentication changes with the team.

Team review should cover the shared route guard, durable re-authentication and rate limits for multiple backend workers, and alignment of the browser cookie lifetime with the database idle deadline. A locked session is rejected by evidence APIs. Deployment needs HTTPS, `COOKIE_SECURE=true`, private storage permissions, ingress limits, independently protected checkpoints, and an operator-approved retention schedule.
