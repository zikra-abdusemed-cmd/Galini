# Galini Implementation Status

Last reviewed: 2026-12-11 (security, authentication, and source-backed support directory)

## Current follow-up: remove email verification (2026-12-11)

Implementation is complete on `codex/security-auth-support`.

### Changes made

- Removed the email-verification token model, verification/resend endpoints, registration/login gating, and protected-route email check.
- Removed the verification page, pending-verification shell, login resend action, and verification registration copy. New registrations can use accounts immediately.
- Kept SMTP transport and `GALINI_PUBLIC_URL` for password-reset emails only; kept the separate verified-professional flag for chat profiles.
- Added Alembic revision `0004_remove_email_verification` to remove the token table from upgraded databases.
- Updated docs, environment comments, API contracts, and tests to explain that email ownership is no longer confirmed.

### Verification

- Backend focused auth/API tests: 17 passed.
- Full backend suite: 206 passed.
- Fresh SQLite Alembic upgrade: passed through `0004_remove_email_verification`.
- Frontend `npm run typecheck`: passed after rebuilding generated route types.
- Frontend `npm test`: 14 passed.
- Frontend `npm run build`: passed; `/verify-email` is absent from generated routes. Next.js emitted the existing missing-ESLint warning.
- `git diff --check`: passed.
- Changes are ready to commit and push on this branch.

## Current follow-up: source-backed support directory (2026-12-11)

Implementation is complete on branch `codex/security-auth-support`.

### Completed so far

- Replaced the fabricated seeded providers with a curated set of six Ethiopian support listings sourced from UNHCR Ethiopia, EWLA, AWSAD, and UNFPA/Setaweet public information.
- Removed additional fabricated provider inserts from authentication demo seeding. Legacy demo listings are removed when unused, or retired and hidden when consultation history references them.
- Added per-listing source and publication dates, source-check/direct-verification/pending/inactive states, review dates, contact-specific verification states, and admin-only provider create/update/review APIs with audit events.
- Public APIs withhold contacts that are pending verification and exclude demonstration listings. Consultation requests reject inactive and demonstration listings.
- Replaced emergency contacts with sourced 911, 991, and 907 listings; historical 7711 is shown as pending with no dial link, and discontinued 6388 is marked inactive with no dial link. No direct phone calls have been made.
- Updated the support and emergency directory interfaces to show evidence dates and contact status.
- Updated the README, deployment guide, integration guide, security/privacy notes, API contract, and this status file to explain the data and its limitations.
- Added API coverage for demo removal, pending contact withholding, emergency status behavior, admin access control, and repeatable production-like seeding.

### Verification completed

- Backend API tests: 16 passed.
- Full backend suite: 206 passed.
- Fresh SQLite `python -m alembic upgrade head`: passed through `0003_verified_provider_directory`.
- Frontend `npm run typecheck`: passed.
- Frontend `npm test`: 14 tests passed.
- Frontend `npm run build`: passed and generated all routes. Next.js reported the existing missing-ESLint dependency warning.
- `git diff --check`: passed.

### Remaining operational verification

- No organization was contacted and no telephone number was called; source checking must not be represented as direct verification.
- Provision trusted admin accounts securely, apply the database migration to a backed-up deployment, and establish a recurring review process for due listings.
- Confirm current 7711 operation and Setaweet's current survivor-service contact; leave their contact details withheld until confirmed.
- Resolve the 929 discrepancy using an authoritative source before adding it to emergency listings.

## Member 2 security and support update (2026-12-11)

The security and authentication changes are completed on branch `codex/security-auth-support`; the directory follow-up and current verification are recorded above.

### Implemented in this update

- Earlier email-verification work was removed by the current follow-up above. Registration/login now use the shared password/session system without email ownership checks.
- Preserved guest access through `/guidance`, `/support-directory`, `/emergency`, `GET /api/v1/providers`, `GET /api/v1/providers/{id}`, and `GET /api/v1/emergency-contacts`.
- Added AES-256-GCM row-bound encryption for assistant messages and consultation message/contact-preference fields using the existing backend-only `GALINI_CHAT_KEY`. Startup migrates legacy plaintext assistant and consultation rows while preserving IDs and text content in ciphertext.
- Added database fields for provider contact details, eligibility, source, verification date, and verification status. The current directory now uses source-backed Ethiopian provider records; see the follow-up section above. No seeded provider has been directly verified.
- Added Addis Ababa Police 991 and Addis Ababa ambulance 907 public contacts with published-source links and location-scoped descriptions.
- Consultation requests now require consent, store user-entered request fields encrypted, and clearly state that no provider receives a referral. No evidence or assistant history is attached.
- Added Alembic revision `0002_security_support.py` and legacy-schema additive columns. Updated authentication, encryption, directory, referral, deployment and API contract documentation.

### Verification at the security/authentication checkpoint

- Backend full suite: 204 passed.
- Focused backend API tests: 14 passed.
- Frontend typecheck: passed.
- Frontend tests: 14 passed.
- Frontend production build: passed and generated all routes; Next.js emitted its existing missing-ESLint dependency warning. Build was run with `API_PROXY_TARGET=http://127.0.0.1:8000` for local configuration.
- Fresh SQLite `alembic upgrade head`: passed.

### Remaining verification and operational work

- Configure production SMTP values and HTTPS `GALINI_PUBLIC_URL` if password-reset delivery is required; delivery cannot be confirmed from this local environment.
- Apply the database migration to a backed-up deployment and keep the existing `GALINI_CHAT_KEY`; legacy storage pages, WAL files and backups can retain plaintext.
- Source review supports the listed information; direct provider checks, emergency test calls, and referral arrangements remain pending.
- Emergency contacts are sourced from published agency pages and have not been confirmed by direct test calls.
- Actual provider referral transmission is not implemented; consultation requests remain consented, encrypted records stored in Galini only. Administrator APIs exist, but there is no self-service admin UI or automatic review scheduler.

This document records the current implementation state of the Galini integration branch and should be updated before presenting the project as production-ready.

## Completed

### Repository integration

- Merged the project branches into `integration/all-branches`:
  - `main`
  - `deployement`
  - `feature/evidence-vault`
  - `initial-project-upload`
- Promoted the unified commit to the remote `deployement` branch.
- Current integration/deployment commit: `d414b15`.
- The original `main` branch has not been force-updated.

### Shared authentication and sessions

- Consolidated the active application around one shared `User` and `AuthSession` model.
- Added email/password registration.
- Added email/password login.
- Retained visibly labeled demo personas for hackathon demonstrations.
- Added server-managed sessions with hashed session tokens.
- Added session expiry and idle timeout handling.
- Added session locking and unlock support through the shared session layer.
- Added session-bound CSRF cookie/header validation.
- Added password hashing with `scrypt`.
- Added re-authentication support for sensitive actions.
- Removed the unused duplicate authentication router from `backend/app/modules/auth/`.

### Backend module integration

The active FastAPI application now registers all major module routers:

- Assistant: `/api/v1/assistant/*`
- Evidence Vault: `/api/v1/evidence/*`
- Support Network: `/api/v1/providers/*` and `/api/v1/consultation-requests`
- Safety Plan: `/api/v1/safety-plan/*`
- Privacy Mode: `/api/v1/privacy/*`
- Support chat: `/api/v1/chat/*`
- Authentication: `/api/v1/auth/*`

The app also exposes:

- `/api/v1/health`
- `/healthz`
- `/api/v1/openapi.json`

### Assistant

- Added curated scenario-based guidance.
- Added retrieval from the reviewed knowledge file.
- Added structured sections for:
  - Immediate safety
  - Actions to consider
  - Evidence preservation
  - Account and device security
  - Legal information and reporting limitations
  - Professional support
- Added source references and disclaimers.
- Added prompt-injection pattern handling for user input.
- Added a frontend assistant page at `/assistant`.
- The assistant does not request intimate images or unnecessary identifying information.

### Evidence Vault

The integrated vault includes:

- Evidence metadata records.
- File uploads using multipart form data.
- File category validation.
- File-size limits.
- MIME/content validation.
- SHA-256 hashing.
- Integrity verification.
- Encryption at rest using Fernet-backed storage.
- Private storage path validation.
- Ownership checks.
- Tamper-evident custody/access events.
- Evidence history.
- Retention preferences.
- Deletion and pending-file cleanup handling.
- ZIP/PDF/manifest exports.
- Hash and legal-admissibility limitations in the user-facing metadata.
- Re-authentication requirements for sensitive exports.
- Additive migration support for early local database schemas.
- Added an Alembic baseline under `backend/alembic/` and documented the production migration path.

### Support Network

- Provider listing endpoint.
- Provider filtering by service type and search query.
- Provider detail endpoint.
- Source-backed Ethiopia listings with publication/source metadata, date-based review, contact-level statuses, and public withholding for pending contact methods.
- Source-reviewed 911, 991, 907 listings; historical 7711 pending, discontinued 6388 inactive; 929 excluded pending authoritative clarification.
- Administrator-only create/update/review-due endpoints with audit events; no self-service administrator UI or automatic review scheduler.
- Consent-based consultation requests.
- Explicit incident-summary sharing choice.
- No seeded fake provider is publicly visible; historical consultations retain only a scrubbed, inactive hidden provider reference where needed.

### Privacy Mode

- PIN setup and removal.
- Scrypt-based PIN verification.
- Failed-attempt lockout.
- Session lock/unlock.
- Idle-lock settings.
- Quick exit UI.
- Neutral page title.
- Explicit limitation that quick exit cannot erase browser history, operating-system logs, DNS records, or network records.
- Locked sessions are rejected by protected backend routes.

### Safety Plan

- Grouped checklist content.
- Complete, incomplete, and not-applicable statuses.
- Persistent per-user progress.
- Reset/delete progress.
- Safety cautions for password changes, blocking, privacy changes, and device changes.
- English and Amharic content.
- Links to existing Galini routes.

### Gemini integration

- Added `GeminiTranslator` for opt-in English/Amharic translation.
- Gemini is preferred when `GEMINI_API_KEY` is configured.
- Anthropic remains an optional fallback provider.
- Added `GEMINI_MODEL` configuration.
- Added mocked Gemini request/error tests.
- API keys are read from environment variables and are not committed.
- The Gemini integration is currently for translation; the curated abuse-response assistant is deterministic and source-grounded rather than generative.

### Security and privacy improvements

- Consistent error-envelope handling for application errors.
- Generic error responses that do not expose stack traces or sensitive input.
- Narrow CORS configuration through `GALINI_ALLOWED_ORIGINS`.
- Secure production cookies through configuration.
- CSRF protection on state-changing routes.
- Server-side ownership enforcement for private resources.
- No raw evidence/message content in audit metadata.
- Opaque resource identifiers for new resources.
- Evidence encryption keys and session keys are configuration-only secrets.
- Public provider responses exclude demonstration entries and withhold unconfirmed phone/email details.

### Deployment

- The API is deployed on Render:
  - `https://galini-api.onrender.com`
- The deployed API exposes the unified OpenAPI routes for authentication, assistant, evidence, support, privacy, safety plan, and chat.
- The repository `deployement` branch now points to the unified integration commit.
- `render.yaml` was updated to use the current canonical environment variable names and `app.main:app`.
- `DEPLOYMENT.md` documents the canonical production variables and key requirements.

## Validation completed

- Backend module/API smoke suite previously passed for:
  - Registration and authentication
  - Health endpoint
  - Assistant guidance
  - Evidence upload/hash/verification
  - Provider listing
  - Safety plan
  - Privacy mode
- Chat, translation, privacy, and safety-plan tests passed in the focused suite.
- Frontend validation rerun successfully:
  - `npm run typecheck`
  - `npm test` — 14 tests passed
  - `npm run build` — production build succeeded
- Gemini mock provider tests passed.
- The deployed API OpenAPI document was checked and confirmed to contain the integrated module routes.

## Still needs to be fixed or verified

### Critical: complete frontend build verification

- Duplicate protected route groups for `/privacy` and `/safety-plan` were removed, keeping the unified `(app)` versions.
- Clean frontend typecheck, unit tests, and production build now pass.
- Remaining build warnings are non-blocking: missing ESLint dependency, invalid local native SWC binary with WASM fallback, and multiple lockfile workspace-root detection.

### Critical: deploy the frontend

- The frontend build and deployment configuration are ready.
- Fixed the deployed-site localhost failure by making the chat/auth API client use same-origin `/api/v1/*` requests; Next.js proxies those requests to the live API.
- Chat WebSocket fallback now derives its URL from the deployed frontend origin instead of defaulting to `localhost:8000` in the browser.
- The active `frontend/next.config.mjs` now contains the API rewrite, `API_PROXY_TARGET` support, and security headers. The duplicate `next.config.ts` was removed so the deployed build cannot silently ignore the rewrite.
- The existing public URL is an API service, not a complete frontend deployment.
- No Vercel or Render deployment token/account credentials are configured in the current environment, so the frontend cannot be published from this session.
- Deploy separately with:
  - Root directory: `frontend`
  - `API_PROXY_TARGET=https://galini-api.onrender.com`
- The final frontend URL must then be added to `GALINI_ALLOWED_ORIGINS` on the API.
- The deployed frontend must be tested for registration, login, assistant, evidence, support, safety plan, chat, privacy lock, and quick exit.

### Critical: production secrets and storage

Before production/demo deployment, configure and verify:

- `GALINI_CHAT_KEY`: base64url encoding of exactly 32 random bytes.
- `EVIDENCE_ENCRYPTION_KEY`: valid Fernet key.
- `DATABASE_URL`: PostgreSQL URL using the supported driver.
- `EVIDENCE_STORAGE_BACKEND=supabase` only after the private storage bucket and credentials are configured.
- `SUPABASE_URL`.
- `SUPABASE_SERVICE_ROLE_KEY`.
- `SUPABASE_EVIDENCE_BUCKET`.
- `GEMINI_API_KEY`, if live translation is required.
- `GALINI_ALLOWED_ORIGINS` containing only the actual frontend origin.
- `GALINI_DEMO_AUTH=0` for production authentication.

Never commit any of these values.

### Backend test cleanup

- Most tests now use isolated app/database fixtures. A compatibility autouse fixture resets the historical module-level app and upload directory for legacy evidence tests.
- Duplicate-email leakage and the stale production-encryption-key expectation were corrected in the tests.
- Legacy tests that assumed locking without a PIN were updated to the final secure PIN contract.
- The legacy evidence tests were corrected to use hashed checkpoint filenames and resolved storage paths.
- Evidence export now preserves the domain-specific `EXPORT_VERIFICATION_FAILED` error envelope.
- The full backend suite passes: 170 tests passed, with one existing Starlette/httpx deprecation warning.
- Add a dedicated integrated end-to-end test suite rather than relying on branch-specific legacy fixtures.

### Database migrations

- Added Alembic configuration, metadata environment, and `0001_initial_schema` baseline under `backend/alembic/`.
- The application still calls `Base.metadata.create_all()` for MVP compatibility; production should run `alembic upgrade head` against a backup before removing that fallback.
- Convert future additive legacy changes into versioned revisions.
- Test the baseline and future upgrades on a copy of the deployed PostgreSQL database before release.

### Authentication hardening

- Add account recovery without exposing whether an email exists.
- Email ownership is not verified; communicate this limitation and ensure recovery addresses are entered correctly.
- Add stronger login/register rate limiting backed by Redis or the database for multi-worker deployments.
- Add session revocation for all active sessions after password changes.
- Added secure password-reset workflows from the deployment branch: generic recovery responses, hashed single-use expiring reset tokens, session revocation after reset, and optional SMTP delivery configuration.
- Review cookie domain/path behavior once the final frontend host is known.

### Evidence hardening

- Add malware scanning where a safe scanner is available.
- Validate additional file signatures/content types for every supported media category.
- Verify Supabase private-bucket behavior in the deployed environment.
- Test storage failure recovery in production-like conditions.
- Document backup retention and the limits of deletion from backups.
- Keep the original upload bytes separate from previews/derivatives.

### AI and content credibility

- Have all Amharic safety/legal text reviewed by a native speaker with GBV-support experience.
- Add reviewed Ethiopian support/reporting references only after confirming their accuracy and availability.
- Do not invent laws, agency names, phone numbers, provider credentials, or emergency availability.
- Label the assistant as reviewed, source-grounded guidance rather than legal advice.
- If Gemini is later used for assistant responses, add explicit disclosure, consent, redaction, provider-retention analysis, and prompt-injection evaluation.

### Operational security

- Add Content Security Policy, HSTS, Permissions Policy, and stricter production headers.
- Add dependency vulnerability scanning to CI.
- Add CI checks for secrets and accidental evidence/database files.
- Add structured redacted logs and an operational audit-retention policy.
- Add a threat model and incident-response runbook under `docs/`.

### Hackathon demo readiness

Before presenting:

1. Use fictional data only.
2. Verify the API and frontend are both reachable.
3. Create a demo account or use visibly labeled demo personas.
4. Demonstrate one blackmail scenario in the assistant.
5. Upload and verify a fictional evidence file.
6. Show the SHA-256 limitation notice.
7. Open the safety plan and mark one step complete.
8. Browse source-backed support listings and explain the source-check, pending, and inactive labels.
9. Set a PIN, lock the session, and unlock it.
10. Demonstrate quick exit and explain its limitations.
11. Test chat and opt-in Gemini translation with a harmless sentence.
12. Confirm no secret, real survivor information, or real intimate content appears in screenshots or logs.

### Recommended release statement

Until the frontend is published and the production migration/secrets/storage configuration is verified, describe Galini as:

> A unified hackathon MVP prototype with integrated digital-abuse guidance, evidence preservation, support discovery, privacy controls, safety planning, chat, and opt-in English/Amharic translation.

Do not describe it as a fully production-ready survivor-support service until the remaining items above are verified.
