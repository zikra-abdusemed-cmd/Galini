# Galini

**Protect. Preserve. Respond.**

Privacy-first digital protection for women experiencing technology-facilitated gender-based violence. Galini is **not** an emergency service, law firm, therapist, or guarantee of legal admissibility.

This repository is the hackathon MVP for the BRUH-Enat *Protecting Women Online* track: one product with five modules sharing a warm ivory, plum, and ink design system, session auth, and `/api/v1` contracts.

## Features

1. **Get Guidance** — local deterministic matching against a reviewed knowledge base, with structured answers and explicit follow-up context. Draft Amharic intent recognition is limited and this branch returns responses in English.
2. **Evidence Vault** — encrypted files and notes, SHA-256 verification, custody history, reauthenticated ZIP/PDF exports, retention preferences, and deletion.
3. **Find Support** — filterable directory of **demonstration** provider listings, saved consultation requests that do not contact a provider, and a separate professional chat entry point.
4. **Privacy & Security** — quick exit, session lock, hashed PIN, idle timeout, honest limitations.
5. **Safety Plan** — grouped checklist with complete / incomplete / not applicable, reset.

## Run locally

### Backend

```bash
cd backend
python3.11 -m venv .venv311
source .venv311/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs: http://127.0.0.1:8000/api/v1/docs

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:3000

The Next.js dev server proxies `/api/*` to `http://127.0.0.1:8000`.

### Tests

```bash
cd backend
python3.11 -m pytest -q
# or: .venv311/bin/python -m pytest -q
```

For the deadline demo, use the [Evidence Vault runbook](backend/app/modules/evidence/DEMO.md) to start both services on loopback with a fresh SQLite database, test ZIP and PDF export, and verify an audit checkpoint. The production frontend needs `API_PROXY_TARGET` at build and startup when the backend uses a non-default address.

## Environment

See `.env.example` and the isolated demo runbook. Use a disposable SQLite database, local storage, and newly generated keys for demonstrations. Set `GALINI_ALLOWED_ORIGINS` to the exact frontend origin used in the browser.

For a hosted hackathon deployment, see [DEPLOYMENT.md](DEPLOYMENT.md). Hosted evidence remains encrypted and private when `EVIDENCE_STORAGE_BACKEND=supabase` is configured.

## Safety notes for demos

- Do not use real survivor data.
- Support listings are labeled demo data.
- Quick exit opens Wikipedia by default; it does not wipe history.
- Hash verification only shows that file bytes match.

## Overhaul verification and demo scope

The overhaul is verified for an isolated competition demonstration with fictional data. See the [design system](design-system/galini/MASTER.md), [integration guide](docs/integration-guide.md), and [security and release limitations](docs/security-and-privacy.md).

- The branch baseline passed 220 backend tests, 33 frontend tests, TypeScript, and a clean production build. The Phase 6 focused run passed 23 backend tests and the isolated browser smoke check. ESLint is not installed.
- npm audit reported zero production findings and six development findings (two critical, one high, three moderate). Next uses a scoped PostCSS 8.5.34 override. The Vitest major upgrade remains unapplied.
- Demo sequence: Home ? safety-first Get Guidance ? fictional Vault upload and integrity check ? custody history and reauthenticated export ? PIN lock and Quick Exit. Show support listings as demonstrations and explain that consultation requests are recorded locally without contacting a provider.
- Do not use real sensitive data. Guidance and consultation text remains readable at rest. Retention, owner deletion, field encryption and migration, multi-worker behavior, production origins and logging, native Amharic review, and screen-reader verification remain open.

These results apply to the feature snapshot before reconciliation with the newer team main branch. Rerun verification on the integrated tree with external services mocked or disabled.
