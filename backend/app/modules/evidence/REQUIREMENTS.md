# Module B requirements checklist

The existing Vault uses the shared `/api/v1` API, authentication dependencies, database session, shared audit logger, and Next.js app shell.

| Area | Status | Remaining work |
| --- | --- | --- |
| Evidence database and metadata | Partial. Existing owner-scoped model stores category, title, notes, source URL, original filename, byte size, SHA-256 and separate incident and upload dates. | Add migrations, sensitive metadata encryption, structured source/reference fields, and reliable UTC normalization across database engines. |
| Upload, storage, and verification | Existing create/list/detail/verify routes use the imported hashing, validation and integrity helpers. Private files use the existing Fernet format and atomic writes. | Add an ingress request-size limit, decide on malware scanning and supported format coverage, and agree on key management and any versioned AES-GCM migration. Signature checks are basic file identification. |
| Shared authentication | Existing unlocked-session checks, owner scoping, CSRF on writes, and recent re-authentication for export and deletion. | Coordinate shared route gating, session renewal and re-authentication policy, and secure cookie settings for HTTPS. |
| Audit and chain of custody | Existing shared database audit entries and tested Module B hash-chain, checkpoint and custody services. | Agree on transactional ordered event persistence, event coverage, protected checkpoints with a separate key, verification, and retention. Distinguish user-reported dates from server UTC events. |
| Download, export, and ZIP | Re-authenticated JSON export exists. Raw file download and ZIP export remain pending. | Agree on owner-scoped download/export contracts, integrity verification before packaging, safe archive entry names, and audit events. |
| JSON verification manifest | Existing manifest includes identifiers, filename, size, SHA-256, and timestamps. | Version the schema and link manifest entries to packaged files, verification results, and custody events. |
| Human-readable verification report | The UI explains individual hash comparisons. | Generate a report with verification results, source and timestamp provenance, and limitations. Hash equality establishes byte agreement with the recorded digest. It cannot establish authenticity or court admissibility. |
| User-controlled retention and deletion | Re-authenticated manual deletion exists. | Add retention settings and expiry, define backup policy, and make metadata and file deletion recoverable across failures. |
| Evidence Vault frontend | Existing shared components support create, list, compare, manifest export, and delete. Vault controls wait for an authorized list response. | Complete metadata/detail flows, communicate supported upload types, and add download, package, report, and retention flows as their APIs land. |

## Next stage

Agree with the database, audit, and authentication owners on durable storage and shared session contracts. Then implement a migration-backed evidence metadata and custody workflow before adding file download and ZIP export.
