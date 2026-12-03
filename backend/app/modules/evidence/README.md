# Module B: Cryptographic Evidence Vault

This package contains the Vault FastAPI router and Module B services.
The router uses the shared evidence model, session dependencies, Fernet key
configuration, and application audit logger. It uses the imported hashing,
verification, validation, and atomic preservation services for uploads.
AES-256-GCM, authenticated audit checkpoints, and custody history are available
as tested services. Live use requires a storage format migration or an approved
key contract for AES-GCM, and durable ordered events plus a protected checkpoint
store for custody.

See the [requirements checklist](REQUIREMENTS.md) for readiness and gaps.
From the backend directory, run `python -m pytest -q` after installing the
dependencies in `backend/requirements.txt`.

## Public module services

- `hashing.py`: SHA-256 for bytes, files, and streams.
- `encryption.py`: AES-256-GCM with a 12-byte random nonce and externally supplied 32-byte keys.
- `integrity.py`: Compare current evidence bytes with an originally recorded SHA-256 hash.
- `validation.py`: Configurable size, extension, declared MIME, and feasible magic-byte validation.
- `preservation.py`: Atomically write caller-supplied bytes under an opaque filename in a private directory. The router supplies ciphertext.
- `audit.py`: Structured audit events, canonical SHA-256 chain, and externally keyed HMAC-SHA-256 checkpoints.
- `custody.py`: Evidence-specific history projection that distinguishes user-reported incident dates from system timestamps and starts custody only at a successful upload event.

## Audit and chain-of-custody integration

`AuditLog.record()` accepts only opaque evidence and actor references, a defined
event type, and an operation result. The event schema intentionally has no
description, file-content, password, or key fields. Event timestamps are
generated in UTC by the service. Supported operations include evidence
creation, upload, access, verification, failed access, download, export,
retention changes, and deletion.

The chain uses deterministic JSON serialization (sorted keys, compact
separators, ASCII escaping) and SHA-256 over each event's canonical fields,
including its sequence and preceding hash. `verify_audit_chain()` reports
structural and cryptographic failures without returning event contents.

Use `create_checkpoint()` with a dedicated integrity key of at least 32 bytes.
Keep that key separate from encryption keys and store the resulting checkpoint
in a separately protected trust location (for example, controlled backup or
key-management infrastructure), not alongside the mutable audit log.
Pass the trusted checkpoint and the same integrity key to
`verify_audit_chain()` or `build_chain_of_custody()`. A checkpoint authenticates
its sequence and head hash; a log shorter than that sequence fails verification.

`build_chain_of_custody()` includes the user-reported incident date as a
separate value and exposes full-log verification status. A successful upload
event is the earliest point at which the service marks custody as established;
creation metadata or a failed upload does not establish custody.

## Scope and limitations

The standalone services rely on their callers for ownership checks and
re-authentication. The Vault remains a prototype. Key rotation, malware
scanning, TLS configuration, durable custody storage, protected checkpoints,
retention, and ZIP export require further integration.

Hash chaining alone cannot detect every complete rewrite: an attacker able to
rewrite the whole log can recalculate unkeyed event hashes. It also cannot
prove that a suffix was not truncated unless verification has a separately
trusted checkpoint at or beyond the removed entries. HMAC checkpoints improve
tamper detection only while the integrity key and trusted checkpoint remain
protected. Protecting and regularly advancing those references requires later
database, backup, access-control, key-management, and operational integration.

A SHA-256 match proves byte equality with the recorded hash. It does not prove
authenticity, truth, identity, creation date, or legal admissibility.
The module does not modify caller bytes. Preservation uses an opaque `.bin`
storage name and retains the original filename separately in integration data.
The caller is responsible for private storage permissions, backups, deletion,
durable append-only persistence, audit retention, actor authentication, trusted
checkpoint storage, and keeping encryption and integrity keys separate from
each other and from stored data. Audit references must be opaque identifiers;
the module does not independently authenticate the actor.
