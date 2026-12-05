# Security and privacy

## Authentication and sessions

- Passwords and privacy PINs use salted scrypt hashes. The session cookie holds an opaque random token. The database stores its SHA-256 digest.
- Session cookies are HttpOnly and SameSite=Lax. The CSRF cookie is readable by the same-origin client. Production mode sets Secure. Configure all legitimate browser origins in GALINI_ALLOWED_ORIGINS, including the public frontend when it proxies the API.
- Database sessions have idle and absolute deadlines (GALINI_IDLE_TIMEOUT_MINUTES, default 30, and GALINI_SESSION_HOURS, default 12). The optional privacy idle screen lock is a separate setting. WebSocket authorization checks do not extend the database deadline.
- Sensitive Vault actions require password reauthentication within five minutes. Grants remain process-local. Lock and logout clear a grant in the worker handling the transition. Keep a single API worker for this MVP until durable, revocable grants and distributed chat delivery have been designed and verified.
- Current-worker chat sockets close on lock and logout. Before receiving a new event or publishing to a recipient, the socket handler checks persisted session status for lock, expiry, or revocation. A previously delivered message or an already-running request may still exist on the client or server.
- Same-origin tabs exchange only lock and sign-out signals. Restored history pages recheck the server before showing protected content. This does not clear all browser or network traces.

## Evidence Vault

The Vault validates file type and request size, stores encrypted originals and sensitive metadata, and hashes original bytes before encryption. Original-file verification compares bytes. Custody-chain verification and independent checkpoints cover recorded Vault events. Neither provides proof of authenticity, authorship, or legal admissibility. Selected exports require reauthentication and are unencrypted when downloaded. Deletion removes live access and may queue private blob cleanup. Backups, replicas, and downloaded copies require separate handling.

## Guidance, support, and chat

Guidance selects from an authored corpus using local deterministic rules. It sends no text to external AI and accepts no evidence attachment. Guidance messages and consultation text are stored in readable database fields. Consultation consent authorizes recording the request in Galini. This form does not deliver a request to a provider. Chat messages are encrypted at rest, and optional translation sends selected text only after account consent. Translation is separate from Guidance.

Audit events use opaque identifiers and bounded metadata. Do not put message bodies, evidence content, search terms, reset tokens, PINs, or credentials in application logs or audit payloads. API errors return generic messages, and unexpected API failures log only the request ID. Configure infrastructure access logs to omit sensitive query strings and never capture request bodies or cookies. App-level safeguards do not configure externally managed logging.

## Proposed lifecycle for team approval

1. Offer optional Guidance history or a session that keeps only the current question in memory. Use explicitly selected topics for follow-ups. Separate consultation storage consent from any future delivery workflow, allow a minimal request where possible, and choose whether to retain a message at all.
2. Add owner-controlled deletion of Guidance sessions and consultation requests. Set a published expiry based on approved product needs. Keep only opaque deletion and expiry audit references. Define cleanup semantics for backups, replicas, exports, and incident holds before releasing deletion claims.
3. If sensitive text must persist, encrypt it at the field level with authenticated encryption bound to owner, record, and field identity. Use versioned ciphertext and separate keys for these purposes. Restrict key access and define rotation, rollback, and recovery procedures.
4. Plan an explicit legacy backfill with secured backups, resumable migration, verification, and a rollback plan. Choose how to handle unreadable or expired legacy records. Verify backup ages and documented restore-time expiry and deletion handling before making deletion promises.

Team approval is needed for collection defaults, retention, deletion rights and exceptions, keys and rotation, migration, and backup behavior. Readable Guidance and consultation text is a release blocker for real sensitive records.
