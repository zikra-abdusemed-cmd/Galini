# Galini Implementation Status

Last reviewed: 2026-12-11 (security, authentication, and source-backed support directory)

## Language switching update (2026-12-11)

Website and Telegram language switching now support English, Amharic, Afaan Oromoo, and Tigrinya.

### Implemented

- Replaced the website's language button grid with an accessible dropdown. The selected language continues to be saved by the existing language provider.
- Localized the public navigation links and the interface labels on the emergency contacts and support directory pages.
- Added Amharic, Afaan Oromoo, and Tigrinya draft translations for all six curated support-provider descriptions and display those descriptions in the selected language on both support-directory pages. A per-card notice flags that these translations need qualified linguistic review; provider names and other source-record fields remain in their source language.
- Localized authentication verification and recovery states, including registration confirmation, login confirmation, and callback errors.
- Added a visible English-content notice on the emergency and public support directories when source-provided listings are shown while another interface language is selected. Provider and emergency contact data remain in their source language.
- Added `/language` and an inline language picker to the Telegram bot. The selected language is stored per linked Telegram account and applied to the bot menu, help, assistant guidance, and safety plan content and controls.
- Added an additive `language` column to existing Telegram account links; new databases receive it through model metadata.

### Verification

- Frontend production build completed with `API_PROXY_TARGET=https://galini-api.onrender.com`; Next.js emitted the existing warning that ESLint is not installed.
- Python syntax compilation passed for the Telegram bot and database migration modules.
- `git diff --check` passed.

Telegram provider/evidence data and some file-import or error messages still use their source text or English. This update adds the language preference and localizes the main bot interaction flows; it does not translate user-submitted or organization-provided content.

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

Latest Member 1 update: 2026-12-11 (Phases 0, 1, and 3A–3C). Earlier integration history is retained below.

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

## Member 1 phase record

Branch `feature/final-judges-feedback`, assessment baseline `5cc9436`. The judges' updated scope makes English, Amharic, Afaan Oromo, and Tigrinya mandatory. The master prompt lists the latter two as future work. Use the live Galini pastel tokens, system fonts, and bundled Ethiopic font where the generated design master specifies a different palette or remote fonts. The runtime proxy configuration is `frontend/next.config.mjs`. The Phase 1 contracts are recorded in [the integration guide](docs/integration-guide.md).

### Phase 0 — Assessment — 2026-12-11

- **COMPLETE** — Finished the approved read-only assessment. Reviewed the root, architecture, integration, security, Evidence Vault, API/event contract, and design documentation and applicable Cursor guidance. Checked the source, configuration examples, and tests against those documents. Mapped the page and API guards, account-owned Guidance history, locale coverage, responsive and accessibility patterns, and Member 2 dependencies.
- **Baseline findings** — Guest Guidance and public general safety access were absent. Provider discovery was protected and used clearly marked demo data. A public Emergency Help interface was absent. English and Amharic interface and curated content existed. Afaan Oromo and Tigrinya were pending. Existing keyboard and responsive components were present, with a full accessibility audit outstanding. The assessment identified persisted sensitive text as a coordination point and required provenance for provider listings and safety content.
- **Files, contracts, and tests** — The assessment changed no files or API contracts and ran no tests. It proposed separate public reads and a stateless Guidance operation alongside private account flows. Phase 1 addressed the guest access findings below. Verified data and language coverage carry forward to Phases 2 and 3.

### Phase 1 — Guest Guidance and general safety — 2026-12-11

- **COMPLETE** — Added the public landing at `/`, guest Guidance at `/guidance`, and general safety instructions at `/safety`. The landing provides Find Support and Emergency Help availability notices. Guidance reuses the deterministic engine, existing sources, safety logic, and disclaimers. General instructions reuse the checklist content and expose no account progress.
- **Contracts** — Under `/api/v1`, `GET /public/assistant/scenarios` returns scenarios and disclaimers, `POST /public/assistant/answer` accepts `{content, scenario_id?, lang?}` for one reply (1–4,000 trimmed characters, `en` or `am`), and `GET /public/safety-plan` returns bilingual groups and items. The responses use the shared envelope and `Cache-Control: no-store`.
- **Security and privacy** — Guest API calls omit credentials. Guest handlers resolve no accounts and create no sessions, questions, answers, or progress records. Each answer is independent. The UI explains server processing and the limits of Quick Exit, including browser history and network records. Existing private route guards, account Guidance, session locking, logout, CSRF, and record ownership remain in place.
- **PARTIAL — Accessibility** — Reused responsive layout, visible focus styles, language controls, and keyboard-operable Quick Exit. Guest Guidance focuses the latest response and respects reduced motion. Loopback checks covered HTTP routes and APIs. Interactive browser and assistive-technology coverage remains pending.
- **PARTIAL — Localization** — English and Amharic are available for the new interface and existing curated content. The `public.*` keys are centralized for Phase 3. Afaan Oromo and Tigrinya interface dictionaries, Guidance, and safety content are **PENDING**. Sensitive Guidance and safety translations are **REVIEW REQUIRED**, including the existing Amharic draft. Interface key parity does not establish safety-content quality.
- **Verification** — 112 focused backend tests passed with one deprecation warning, including four new public API tests. Coverage included guest non-persistence, authenticated Guidance, protected records, expired and locked sessions, CSRF, Safety Plan, Vault, chat, and Telegram. All 14 frontend unit tests passed, along with typecheck and the production build. ESLint was unavailable during the build. Loopback smoke tests verified three public pages, seven private redirects, and the proxied guest APIs, lock, and logout using synthetic data.
- **New files** — `frontend/app/(public)/{layout,page,guidance/page,safety/page}.tsx`, `frontend/components/layout/PublicNavigation.tsx`, `frontend/features/assistant/GuidancePage.tsx`, and `backend/tests/test_public_guidance.py`.
- **Modified files** — `backend/app/main.py`, `backend/app/modules/{assistant,safety_plan}/router.py`, `frontend/app/(app)/assistant/page.tsx`, `frontend/lib/api.ts`, `frontend/lib/i18n/{en,am}.ts`, and `docs/integration-guide.md`. The public route-group landing replaced the old `frontend/app/page.tsx` redirect. This status update records the phase separately.
- **BLOCKED — Phase 2 data dependency** — Member 2 owns verified provider and emergency contact data and referral security. Agree on the public read schema and verification fields before wiring the interfaces. Member 2 also owns email verification and encryption of authenticated sensitive text. Keep those changes on the account paths and preserve the shared Guidance engine contract used by Telegram.
- **Next steps** — After approval, integrate Member 2's verified data in Phase 2. Complete all four languages and obtain safety-content review in Phase 3. Continue browser accessibility and private-flow regression checks. No later implementation phase is in progress.

### Phase 3A — Four-language infrastructure — 2026-12-11

- **COMPLETE — Infrastructure** — The existing provider and shared selector accept `en`, `am`, `om`, and `ti` on public, sign-in, registration, and authenticated pages. Native names carry their own language tags. The provider restores a valid browser preference, uses the primary browser language when no valid preference is saved, and defaults to English. `<html lang>` reflects the selection. English fallback has a visible notice and `<body lang="en">` so assistive technology can use the reading language. The existing bundled Ethiopic font and system stack remain in use.
- **COMPLETE — API locale contract** — Guest and authenticated Guidance accept the four codes and reject unknown values with 422. `data.lang` reports the actual answer language. Oromo and Tigrinya requests currently return curated English. Public and private Safety Plan payloads remain bilingual, and the UI selects English fallback for the two new locales. Guest non-persistence, authenticated privacy controls, and Telegram contracts remain compatible. The independent consent-based chat translation API remains English/Amharic, with no per-message translation action targeting Oromo or Tigrinya.
- **PARTIAL — Localization and accessibility** — English and Amharic interface and curated content are available. The Oromo and Tigrinya dictionaries expose the same keys and placeholders through English fallback. Phase 3B interface translations and Phase 3C category-specific Guidance and safety translations are **PENDING**. The Amharic safety draft and any new sensitive translations are **REVIEW REQUIRED**. The selector retains native buttons, visible focus, and pressed-state announcements. Screen-reader testing and a broader responsive audit remain pending.
- **Verification** — 143 focused backend tests passed with one deprecation warning, including the Phase 1 regression cases and the added public and authenticated locale cases. All 25 frontend unit tests passed, along with typecheck and the production build. ESLint was unavailable during the build. A 375px Edge loopback smoke test verified four-language switching, reload persistence, invalid-preference fallback, HTML and reading-language attributes, login and registration, public and personal Safety Plan fallback, and a guest answer marked as English. Edge reported Noto Sans Ethiopic glyphs for Tigrinya and Segoe UI Semibold glyphs for Afaan Oromoo.
- **New files** — `frontend/lib/i18n/{om,ti}.ts`.
- **Modified files** — `frontend/lib/i18n/{index.tsx,en.ts,am.ts,i18n.test.ts}`, `frontend/components/shared/LanguageSwitcher.tsx`, `frontend/features/{assistant/GuidancePage.tsx,safety-plan/SafetyPlanPage.tsx,chat/ThreadView.tsx}`, `frontend/app/(public)/safety/page.tsx`, `backend/app/modules/assistant/{engine,router}.py`, `backend/tests/test_public_guidance.py`, `docs/{integration-guide,modules-d-e-i18n-translation}.md`, and this status file.
- **BLOCKED — Phase 2 data dependency** — Phase 2 is deferred while Member 2 prepares verified provider and emergency data and public contracts. Agree on actual content language and verification provenance for returned records. Member 2 retains ownership of persisted-text encryption, email verification, and referral security. Phase 3A used local testing and added no translation service.
- **Next steps** — After approval, add Phase 3B interface translations and review the fallback treatment as translations ship. Prepare reviewed Guidance and safety content for Phase 3C. Resume Phase 2 when the verified data contract is ready. No further phase is in progress.

### Phase 3B — Four-language interface localization — 2026-12-11

- **COMPLETE — Interface implementation** — All four dictionaries contain 511 keys with matching placeholders. Afaan Oromo and Tigrinya now use draft translations across public pages, account pages, Evidence Vault, support and consultation, Safety Plan controls, privacy, chat, and the Home companion. English remains canonical. Existing Amharic translations were retained and expanded for new interface keys. The English-copy check allows only intentional brand or technical tokens and the deferred safety advisory.
- **COMPLETE — UI gaps addressed** — Localized chat and lock copy, companion speech and accessibility labels, evidence file picker captions, form validation, and missing-page and session-unavailable messages. Error and result feedback retains translation keys so it can update on a language change. Provider data, user text, filenames, hashes, and identifiers remain outside the dictionaries. Native browser or OS surfaces, reset emails, export reports, and Telegram bot text are outside this web interface pass.
- **PARTIAL — Sensitive content** — Afaan Oromo and Tigrinya Guidance scenario names and replies, checklist details, and `plan.safetyBody` still use existing English content. Relevant views show localized fallback notices and mark the fallback text's language. Phase 3C translation and qualified review are **PENDING**. Generated interface copy and the existing Amharic safety draft are **REVIEW REQUIRED**.
- **Privacy and contracts** — The first-party `galini_lang` cookie stores only the locale for rendering a translated HTTP 503 before the interface loads. Browser preference persistence still uses `galini.lang`. The language cookie alone gives no private access. The session check and fail-closed 503 are preserved. Backend APIs, guest non-persistence, and Member 2's owned services were unchanged in this phase.
- **Verification** — All 29 frontend unit tests passed, including key parity, placeholder parity, non-empty values, Ethiopic script checks, unintended English copy checks, and locale resolution. Typecheck and the production build passed. ESLint was unavailable. At 375px, Edge passed 15 public and authenticated route checks in each of the four languages, including preference persistence, localized validation and consultation, and no horizontal overflow in the tested content. It confirmed the companion label, Ethiopic and Latin glyph rendering, explicit English Guidance fallback, signed-out redirects, and the localized fail-closed HTTP 503. Screen-reader and linguistic audits remain outstanding.
- **New files** — `frontend/lib/i18n/preference.ts`, `frontend/components/shared/ContentLanguageNotice.tsx`, and `frontend/app/not-found.tsx`.
- **Modified files** — `frontend/lib/i18n/{en,am,om,ti,index.tsx,i18n.test.ts}`, `frontend/middleware.ts`, `frontend/app/layout.tsx`, the four account and recovery pages, the Home, Evidence Vault, Find Support, and public safety pages, shared input and language controls, UI messages in Guidance, Safety Plan, privacy, and chat, and the local companion script and typings. Updated [the integration guide](docs/integration-guide.md#locale-contract-phase-3), localization notes, and this status record.
- **Next steps** — Phase 2 remains deferred while Member 2 prepares verified provider and emergency records and API contracts. Preserve their ownership of referral security, email verification, and persisted-text encryption. After approval, proceed with Phase 3C using reviewed source content and explicit fallback behavior. No later phase is in progress.

### Phase 3C — Four-language Guidance and Safety Plan — 2026-12-11

- **COMPLETE — Curated content implementation** — English and Amharic source text was retained. Afaan Oromo and Tigrinya drafts cover all five scenario titles, eight source documents, six section headings, nine fixed responses and notices, four next-step labels, disclaimers, and associated retrieval terms. Public and personal Safety Plans cover all five groups, 15 steps, seven cautions, and the general advisory in all four languages. Existing checklist IDs, links, and saved progress are preserved. The interface dictionaries still contain 511 keys each.
- **COMPLETE — Intent matching and contracts** — Added Oromo and Tigrinya cue phrases for each scenario and for urgent risk, self-harm, deadline pressure, and greetings. Unicode normalization handles case, apostrophe variants, Ethiopic word separators, and whitespace. Deterministic retrieval retains the existing safety-section order and source IDs. Guest and authenticated responses distinguish `requested_lang` from actual `lang`. The catalog and both Safety Plan responses include translation-review metadata. The [locale contract](docs/integration-guide.md#locale-contract-phase-3) documents additive fields and labeled English fallback for incomplete locales.
- **REVIEW REQUIRED — Sensitive translations** — Amharic, Afaan Oromo, and Tigrinya carry explicit draft review flags on Guidance and Safety Plan content. The mapped corpus has no known missing locale fields. Qualified linguistic and safety review is pending, including idioms and vocabulary outside the tested examples. The feature uses existing source material and no external translation service.
- **Security and privacy** — Guest responses still create no account, session, question, or answer record. Authenticated ownership, CSRF and lock checks, personal checklist progress, and Telegram's existing entry points remain in place. Member 2 retains authenticated sensitive-text encryption and referral security.
- **Verification** — 165 focused backend tests passed with one existing deprecation warning. Coverage included all four locale contracts, vocabulary variants, safety priority, attribution, whole-answer fallback, guest non-persistence, private progress and access controls, and Telegram. All 31 frontend unit tests, typecheck, and the production build passed. ESLint was unavailable. At 375px, Edge passed guest and signed-in Guidance and public and personal Safety Plan checks in all four languages, including actual language tags, wrapping, and private progress across language switches. A source comparison confirmed existing English and Amharic values and checklist identifiers were preserved.
- **New file** — `frontend/lib/i18n/content.ts`. **Modified files** — `backend/app/modules/assistant/{engine.py,router.py,knowledge/sources.json}`, `backend/app/modules/safety_plan/{content,router}.py`, the assistant, public Guidance and Safety Plan backend tests, `frontend/features/{assistant/GuidancePage.tsx,safety-plan/SafetyPlanPage.tsx}`, Home and public safety pages, `frontend/components/shared/ContentLanguageNotice.tsx`, `frontend/lib/api/plan.ts`, the locale dictionaries and tests, integration and translation notes, and this status record.
- **DEFERRED — POST-MERGE INTEGRATION** — Phase 2 follows Member 2's integration instruction below.

### Member 1 handoff — 2026-12-11

- **COMPLETE** — Phases 0, 1, and 3A–3C are approved. Guest Guidance and general safety access, four 511-key interface dictionaries, and curated Guidance and Safety Plan content are implemented for English, Amharic, Afaan Oromo, and Tigrinya. The API reports actual answer language and the UI labels English fallback. No Member 1 implementation is in progress.
- **DEFERRED — POST-MERGE INTEGRATION (Phase 2)** — Once the branches are integrated, agree with Member 2 on public read endpoints and verified provider and emergency-contact schemas, including provenance, service area, availability, actual content language, and empty/error states. Connect the landing and Find Support and Emergency Help views to those endpoints. Display verified data only on the public surfaces. Keep consultation, professional chat, and personal data behind their existing controls. Verify public data and referral behavior with synthetic fixtures before final sign-off.
- **REVIEW REQUIRED / PENDING** — Qualified linguistic review of interface drafts and sensitive Amharic, Oromo, and Tigrinya content remains open. Edge verified representative flows at 375px in four languages. A wider responsive, keyboard-only, and screen-reader audit remains pending. Recorded verification is 165 focused backend tests, 31 frontend unit tests, typecheck, and production build passed. ESLint was unavailable. After integration, rerun the backend and frontend suites, typecheck, build and lint when available, and smoke-test guest non-persistence, locale fallback, private guards and lock/logout, email verification, encrypted saved Guidance, referrals, Vault and Telegram. Integrated results are pending.
- **Shared files** — Review `backend/app/main.py`, `backend/app/core/auth.py`, `backend/app/modules/assistant/router.py`, and `backend/app/modules/support/router.py` with Member 2. Coordinate frontend changes in `middleware.ts`, `lib/api.ts`, `lib/auth/AuthContext.tsx`, login/register, Evidence and Support pages, the public landing, and `lib/i18n/`. Preserve guest statelessness, Guidance locale metadata, private auth/CSRF and referral boundaries, and Telegram's current contract. Keep the merged API contract in `docs/integration-guide.md`.

### Confirmed Backend-Frontend API Agreement

Date: 2026-12-11. These integration decisions were supplied in the frontend task brief and remain subject to reconciliation with the teammate's actual OpenAPI specification.

1. APIs use the existing `/api/v1/` prefix and backend response conventions.
2. Internal roles are `lawyer`, `psychologist`, and `counselor`; the interface displays **Counsellor**.
3. Legacy `therapist` functionality remains separate.
4. Role-specific responses omit unauthorized sensitive fields completely.
5. Admin data is limited to workflow and assignment metadata, without descriptions, survivor contact information, or confidential notes.
6. Consent is checked by the backend on every protected consultation access.
7. Confidential notes are separate, encrypted, and restricted to their authorized author.
8. Reassignment does not automatically transfer confidential notes.
9. Existing backend encryption and key-management services are reused; no frontend encryption is introduced.
10. Full appointment management is deferred until the core consultation workflow is complete.
11. Guest access to public safety and support resources is preserved.
12. Supported interface languages are English, Amharic, Afaan Oromo, and Tigrinya.
13. The backend teammate completed Phase 1 RBAC on `feature/role-based-dashboards` (remote commit observed: `3b3be79`).
14. The backend teammate is proceeding with professional registration, verification, admin approval, and consultation workflow implementation.
15. This frontend branch is `feature/professional-dashboards1`.
16. Actual endpoint specifications and OpenAPI documentation are pending.
17. Provisional frontend paths and schemas must be reconciled before claiming full integration.

#### Frontend work in this phase

- Added lawyer, psychologist, and counsellor dashboards under `/lawyer/dashboard`, `/psychologist/dashboard`, and `/counsellor/dashboard`. Shared responsive UI covers overview, assigned consultation list/detail, status, optional appointment data, confidential-note boundaries, and read-only professional profile information.
- Added separate provisional frontend response types for survivor, lawyer, psychologist, counsellor, and workflow-only admin metadata. The UI shows protected descriptions, alias, and contact preference only when the response explicitly reports granted consent. Status controls only appear for server-provided `allowed_actions`.
- Added a survivor consultation overview and progress display to `/home`. It does not infer assignment, consent, appointment, or successful submission. It exposes cancellation only when the response explicitly includes `allowed_actions: ["cancel"]`, then calls the provisional cancel path. A missing consultation endpoint shows a pending-integration message rather than mock data.
- Reused the source-backed Ethiopian awareness content present in the working tree on the survivor home. The displayed statistic links to its cited source; other language variants remain marked as drafts for qualified review.
- Extended the existing four-locale dictionaries and kept English as a visibly flagged fallback for untranslated dashboard copy. New Oromo, Amharic, and Tigrinya wording is draft content and needs qualified review.
- API paths and response mappings are centralized in `frontend/lib/api/consultations.ts`. All consultation reads use `no-store`; locked-session responses are forwarded to the existing lock handler. These endpoints remain provisional and are not connected to a deployed backend contract.
- **API integration:** no new consultation endpoint is confirmed or connected. The survivor list and conditional cancel, professional list/detail/status/notes, and professional profile reads are provisional paths. Notes/profile editing and consent updates remain pending actual backend support.
- No backend files or admin dashboard were added. Profile editing, consent changes, and appointment management await confirmed API support. Cancellation remains provisional until the endpoint is confirmed.

#### Verification and remaining work

- Frontend unit tests, including route-role and API-path checks: 39 passed across four test files.
- Type checking: passed.
- Production build: passed with `API_PROXY_TARGET=http://127.0.0.1:8000`; Next.js reported ESLint is not installed, so linting remains unavailable.
- Existing backend suite: 234 passed, 2 failed. The failures are `test_registration_and_login_need_no_email_verification` (expected 404 for resend-verification, received 403) and `test_guest_routes_do_not_unlock_private_apis` (expected 401 for public `/providers`, received 200). No backend files were changed in this frontend task; the latter expectation also conflicts with the documented public provider route.
- No browser-based role, responsive, keyboard, or screen-reader audit was performed in this phase. Backend tests and end-to-end consultation/consent/notes checks await the teammate's endpoints and schemas.
- Reconcile all provisional response fields, status actions, and routes with OpenAPI before integration. Obtain qualified review for dashboard translations and sensitive safety content.

#### Complete file inventory for this branch

- **New routes:** `frontend/app/(app)/lawyer/dashboard/page.tsx`, `frontend/app/(app)/psychologist/dashboard/page.tsx`, `frontend/app/(app)/counsellor/dashboard/page.tsx`.
- **New dashboard components and checks:** `frontend/features/professional-dashboard/ProfessionalDashboard.tsx`, `frontend/features/professional-dashboard/ProfessionalDashboard.test.ts`, `frontend/features/survivor-dashboard/SurvivorConsultationOverview.tsx`, `frontend/lib/api/consultations.ts`, `frontend/lib/api/consultations.test.ts`.
- **Modified frontend integration:** `frontend/app/(app)/home/page.tsx`, `frontend/components/layout/AppShell.tsx`, `frontend/lib/api.ts`, `frontend/lib/api/client.ts`, `frontend/middleware.ts`, `frontend/types/chat.ts`.
- **Modified localization and tests:** `frontend/lib/i18n/en.ts`, `frontend/lib/i18n/am.ts`, `frontend/lib/i18n/om.ts`, `frontend/lib/i18n/ti.ts`, `frontend/lib/i18n/i18n.test.ts`.
- **Pre-existing awareness work preserved and included by the explicit push request:** `frontend/app/(public)/page.tsx`, `frontend/lib/i18n/awareness.ts`, `docs/landing-awareness-content.md`.
- **Implementation record:** this appended section in `IMPLEMENTATION_STATUS.md`; no previous entries were removed or replaced.

#### Awareness source review

- The 24% physical-violence statistic shown on the survivor home is attributed to UNICEF's 2024/25 EDHS summary and linked to the source. The older 34% spousal-violence, 10% sexual-violence, 22.5% help-seeking, and 66% non-disclosure figures in the preserved awareness dataset were checked against the UN Women 2016 EDHS analysis and the DHS 2016 report; each remains labeled with its population, measure, and survey year.
- The 19.8% partner-violence, 65% FGM/C, and 40.3% child-marriage entries were checked against UNFPA's Ethiopia GBV dashboard and retain the original data periods and measures. UNICEF's 2024/25 summary reports newer child-marriage and FGM/C estimates; the preserved older values are explicitly labeled as historical and not directly comparable.
- The 50% expected-negative-reaction figure was checked against Afrobarometer AD861 (23 September 2024) and remains labeled as public perception, not violence prevalence or survivor experience.

## Role-based dashboards Phase 1 — Backend authorization — 2026-12-11

- Implemented on `feature/role-based-dashboards` at integrated baseline `4b86d73`. Guest Guidance, general safety, emergency contacts, and provider discovery remain public. Consultation submission requires an unlocked survivor account, session CSRF outside demo mode, consent, and an eligible listing under the integrated directory rules. The request owner comes from the session. Consultation text and contact preferences use the existing encrypted storage path.
- Lawyer, psychologist, counselor, and legacy therapist chat accounts require verification for their current role and assignment to the conversation. HTTP chat and live WebSocket delivery recheck authorization. Survivors control blocking and deletion. Admins retain directory administration and have the same ownership restrictions as other accounts for private Vault records, notes, saved Guidance, and messages. Registration creates survivor accounts.
- Migration `0005_professional_verification` separates role-specific credentials from account email confirmation. It preserves verified local and demo legacy professional roles, including `therapist`. Operations must review credentials for passwordless, email-linked professional accounts whose old flag could represent email confirmation. Role provisioning, credential review, and revocation remain operational processes. The existing chat interface recognizes the new role values in English, Amharic, Afaan Oromo, and Tigrinya.
- Verification covered 132 backend tests across the regression run and a rerun of two corrected baseline assertions. The final authorization and WebSocket run passed 14 tests. Frontend typecheck and all 31 frontend tests passed. SQLite upgrades passed on a fresh database and from revision `0004_remove_email_verification` with an existing therapist.
- PostgreSQL migration and rollout validation remain pending. Consultation delivery, clinician notes as a separate resource, and role-based dashboards are outside this phase. See the [Phase 1 API permissions](docs/integration-guide.md#role-based-dashboard-phase-1-api-permissions).

## Role-based dashboards Phase 2 — Professional applications — 2026-12-11

- Added submission, personal status and pending withdrawal for lawyer, psychologist and counselor applicants. Administrators have a filtered review queue, restricted application details, and approval and rejection actions. Legacy therapists retain their existing role and credential path.
- Migration `0006_professional_applications` adds a partial unique index for one pending application per account. Decisions use a conditional update of pending state. Approval updates the account role, role-specific verification, application, audit event and session revocations atomically. Revoked WebSockets are closed in the approving process and remain subject to Phase 1 session checks on inbound traffic and delivery.
- Credential summaries and private review reasons use the existing authenticated encryption service. Summaries and audit events omit sensitive text. The API requires a non-demo administrator for review, rejects self-decisions, and checks the session CSRF token on writes. Existing private record ownership remains account-scoped.
- Added protected application and review pages and localized the interface in English, Amharic, Afaan Oromo and Tigrinya. See the [Phase 2 API contract](docs/integration-guide.md#role-based-dashboards-phase-2-professional-applications).
- Verification passed for 137 backend regression tests, six focused Phase 2 tests, 31 frontend tests, TypeScript and the production build. The build reported the existing missing ESLint dependency. A loopback production-route smoke test passed for guest, survivor and administrator access. SQLite passed migration 0005, the upgrade from 0005 to 0006, and a fresh upgrade to 0006. PostgreSQL DDL compiled with the partial unique index. Live PostgreSQL execution and qualified linguistic review remain pending.
- An administrator verifies credentials independently and records the outcome in Galini. Registry integration, document uploads, consultation delivery and a full admin dashboard remain outside Phase 2.

## Role-based dashboards Phase 3 — Consultation workflow API — 2026-12-11

- Added survivor submission, ownership-scoped status and detail, cancellation, and consent updates. Verified lawyer, psychologist, and counselor accounts opt in through their consultation profile. Administrators can assign and reassign matching active professionals and view workflow metadata. The existing legacy therapist role remains available through Phase 1 chat.
- Consultation mutations check the last observed version. Appointment scheduling remains deferred. Reassignment immediately removes the former professional's access and clears the consent scopes. The survivor must consent again before the replacement can read the case. Identity is anonymous by default, with separate permissions to share the description, contact and account alias.
- Consultation descriptions, contact fields and confidential notes use the existing AES-GCM private text service. Notes are visible only to their author within the current authorized assignment. Audit events record state, assignment and consent metadata without private text. Directory-based requests retain their existing encrypted records and consent semantics; they are not imported into the new assignment queue.
- See the [Phase 3 API contract](docs/integration-guide.md#role-based-dashboards-phase-3-consultation-workflow) for exact bodies, role-specific responses, pagination, state transitions and errors. No dashboard or localization files changed.
- Verification passed for 110 backend regression tests and seven focused consultation checks, including the legacy endpoint, assignment races and consent withdrawal during note creation. Migration `0007_consultation_workflow` passed on fresh SQLite and from revision 0006 with an unchanged legacy consultation row. PostgreSQL schema DDL compiled; live PostgreSQL migration and concurrency testing remain pending.

## Role-based dashboards Phase 4 — Administrator workspace — 2026-12-11

- Added a responsive administrator workspace at `/admin` with database-backed role, professional, application, consultation and provider counts. The account directory supports search, filtering and pagination and reports current session state. It grants no direct account mutation permissions; professional promotion still uses Phase 2 review.
- Integrated the Phase 2 credential review page, Phase 3 consultation queue and assignment actions, and the existing provider create/edit workflow with source and verification details. Reassignment confirmation explains fresh consent and loss of access for the former professional. Administrative activity exposes only the action, timestamp and event ID for an explicit allowlist.
- New reads require an unlocked, non-demo administrator. Provider writes use the session-bound CSRF token. Dashboard and audit responses omit private survivor records and sensitive audit payloads. Localized the interface in English, Amharic, Afaan Oromo and Tigrinya. See the [Phase 4 API contract](docs/integration-guide.md#role-based-dashboards-phase-4-administration).
- Verification passed for 143 backend regression tests, four focused admin/provider checks, 31 frontend tests, TypeScript and the production build. The build reported the existing missing ESLint dependency. No database migration is required.
- A local production-build smoke test in Edge at 375 px used fictional accounts to verify the overview, user search, credential approval, consultation assignment and reassignment, provider editing, audit activity and four-language switching. Guest and survivor requests to administrator pages were redirected. Qualified linguistic and broader assistive-technology review remain pending.
### AI Chat Translator — Google Cloud NMT — 2026-12-12

- **Branch / worktree** — `feature/ai-chat-translator` in the sibling worktree `Galini-ai-chat-translator`, isolated from `feature/professional-dashboards1`.
- **IMPLEMENTED — Provider** — `GoogleCloudTranslationNMT` in `backend/app/modules/chat/translate.py` uses the official `google-cloud-translate` v3 client with `models/general/nmt` (never the Translation LLM). One `translateText` call auto-detects source and returns it; same-language results return the original. The blocking gRPC client runs via `asyncio.to_thread`. Selected only when `GOOGLE_CLOUD_TRANSLATION_ENABLED=1` and `GOOGLE_CLOUD_PROJECT_ID` are set; otherwise the pre-existing Gemini/Anthropic translators remain as fallback. Provider is disabled by default.
- **IMPLEMENTED — API** — Additive endpoints under `/api/v1/chat`: `GET /translation` (availability + consent), `POST|DELETE /translation/consent`, `GET|POST /translation/automatic`, `POST /translate` (draft), `POST /conversations/{id}/messages/{mid}/translate`. Auth, CSRF, session-lock, conversation membership (404 for outsiders), consent (403), and a 20/min rate limit are enforced server-side. Audit records actions and target language only — never text.
- **IMPLEMENTED — UI** — Per-message Translate action with loading, error/retry, AI-translation label, and an original/translation toggle that never re-calls the provider. Composer draft translation into all four languages with restore. Chat-menu translation settings: automatic incoming-message opt-in (requires the disclosure first), target-language selector (en/am/om/ti), third-party processing explanation. Session dedup (`messageId:target`) plus a seen-set guarantee only messages arriving after enabling are auto-translated — history is never fanned out, outgoing messages are never auto-translated, and delivery is never blocked.
- **PRIVACY** — Consent is recorded per account (`chat_translation_consent`, who + when only) and withdrawable. Translations are not persisted anywhere (no DB, no localStorage). Only message/draft text leaves Galini. **PENDING** — Google data-processing terms, retention, privacy-policy disclosure, and project approval before production enablement.
- **LIMITATION** — Automatic-translation preferences are stored in memory per user (reset on restart, not shared across workers). Persisting them needs a profile/settings table — coordination item with the backend teammate; no migration added.
- **i18n** — New `tr.*` and `menu.translation` keys in all four dictionaries (en/am/om/ti); language names use native script. New automated-translation logic extracted to `features/chat/autoTranslate.ts` with unit tests.
- **Verification** — `tests/test_translation.py`: 40 passed (consent, membership, rate limit, validation, sanitized provider errors, NMT request shape, same-language skip, automatic-settings contract). Full backend suite: 247 passed, 2 failed — both failures (`test_api.py` email-verification, `test_public_guidance.py` providers guard) reproduce on the clean base commit and are unrelated. Frontend: typecheck clean, 35 unit tests passed, production build passed (ESLint unavailable, as in prior phases). The live Google call has NOT been run — no credentials were available; the NMT client is unit-tested against a fake client.
