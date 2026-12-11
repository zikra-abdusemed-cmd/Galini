# Galini

**Protect. Preserve. Respond.**

Privacy-first digital protection for women experiencing technology-facilitated gender-based violence. Galini is **not** an emergency service, law firm, therapist, or guarantee of legal admissibility.

This repository is the hackathon MVP for the BRUH-Enat *Protecting Women Online* track: one product with five modules sharing a pastel pink / beige / ivory theme, session auth, and `/api/v1` contracts.

## Features

1. **Get Guidance** — scenario-based answers from a reviewed knowledge base (no invented statutes).
2. **Evidence Vault** — encrypted uploads, SHA-256 hashing and verification, export manifest, deletion.
3. **Find Support** — public directory with source-backed Ethiopian support information, visible verification status, and withheld unconfirmed contact details.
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

The public landing and awareness page is the homepage at http://localhost:3000. See the [landing and awareness notes](docs/landing-and-awareness.md) for source checks, translations, and privacy details.

The Next.js dev server proxies `/api/*` to `http://127.0.0.1:8000`.

### Tests

```bash
cd backend
python3.11 -m pytest -q
# or: .venv311/bin/python -m pytest -q
```

For the deadline demo, use the [Evidence Vault runbook](backend/app/modules/evidence/DEMO.md) to start both services on loopback with a fresh SQLite database, test ZIP and PDF export, and verify an audit checkpoint. The production frontend needs `API_PROXY_TARGET` at build and startup when the backend uses a non-default address.

## Environment

See `.env.example`. Defaults work for a local demo (SQLite + generated encryption key under `backend/data/`).

For a hosted hackathon deployment, see [DEPLOYMENT.md](DEPLOYMENT.md). Hosted evidence remains encrypted and private when `EVIDENCE_STORAGE_BACKEND=supabase` is configured.

## Safety notes for demos

- Do not use real survivor data.
- The support directory contains source-backed records for EWLA, AWSAD, UNHCR Ethiopia, Menelik II and Gandhi Memorial One-Stop Centres, and Setaweet. A source review is not direct provider confirmation; records disclose pending and inactive status.
- Guest access is available at `/guidance`, `/support-directory`, and `/emergency` without registration.
- Password reset emails use the SMTP settings in `.env.example`; account registration and sign-in do not require email verification.
- Application-level AES-256-GCM encrypts assistant conversation text and consultation request text/contact preference with `GALINI_CHAT_KEY`. Keep this key backed up separately from the database.
- Quick exit opens Wikipedia by default; it does not wipe history.
- Hash verification only shows that file bytes match.
