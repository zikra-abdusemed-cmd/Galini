# Free hackathon deployment

This deployment keeps the existing FastAPI account system. Supabase supplies PostgreSQL and a private object bucket; Render hosts the API; Vercel hosts the Next.js frontend. The browser talks to the API through the Next.js rewrite, so session cookies stay on the frontend origin.

## EthioDeploy alternative

For the API, create an EthioDeploy project from this repository and set **Root Directory** to `backend`. The repository is a monorepo; do not build the API from the repository root. Nixpacks will then find `backend/requirements.txt` and `backend/.python-version`.

- Leave the Install and Build commands blank so Nixpacks installs `requirements.txt`.
- Set Start command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers`.
- Add the EthioDeploy Postgres addon. It injects `DATABASE_URL`; the backend normalizes the addon's `postgresql://` URL to the installed psycopg driver.
- Set the same production secrets and Supabase Storage variables listed in the Render section below. Set `EVIDENCE_STORAGE_BACKEND=supabase` and create the private bucket first; EthioDeploy app files are temporary between deploys.
- Deploy the Next.js frontend separately on Vercel with Root Directory `frontend`. Production defaults to `https://galini.ethiodeploy.app`; set `API_PROXY_TARGET` in Vercel only if you need to override that URL. Local development defaults to `http://127.0.0.1:8000`.

EthioDeploy Free sleeps after 30 minutes without traffic, so an idle service may take time to wake. Its managed Postgres has 512 MB and daily backups; see [EthioDeploy's free backend plan](https://ethiodeploy.com/free-backend-hosting) and [Python deploy guide](https://ethiodeploy.com/deploy/python) for current details.

## 1. Create the Supabase project

1. Create a Supabase project and save its database password.
2. Create a **private** Storage bucket named `evidence-private`.
3. Keep the bucket private. The backend encrypts evidence before upload and uses the service role key server-side; the browser never receives that key.
4. Copy the project URL, service role key, and the PostgreSQL **session pooler** connection string from Project Settings. Use the session pooler if the direct database hostname is unreachable from your host.
5. Change the connection URL scheme to `postgresql+psycopg://` for this SQLAlchemy app.

Supabase Free currently includes 500 MB database space and 1 GB object storage, but projects with low activity may pause after a week. Check the current limits in Supabase before launch.

## 2. Deploy the API on Render

The active application uses the shared Galini session/auth system and expects these canonical variables. Do not use the legacy `ENVIRONMENT`, `SECRET_KEY`, or `SESSION_IDLE_MINUTES` names from older branches:

- `GALINI_ENV=production`
- `GALINI_DEMO_AUTH=0`
- `GALINI_CHAT_KEY`: a base64url encoding of exactly 32 random bytes
- `EVIDENCE_ENCRYPTION_KEY`: a Fernet key
- `DATABASE_URL`: a PostgreSQL URL; `postgres://` and `postgresql://` are normalized automatically
- `GEMINI_API_KEY`: optional; enables opt-in Amharic/English translation
- `GALINI_ALLOWED_ORIGINS`: the exact deployed frontend origin(s)

Keep `GALINI_CHAT_KEY` and `EVIDENCE_ENCRYPTION_KEY` backed up securely. Rotating either key without a migration makes existing encrypted data unreadable.

1. Push this repository to a Git provider and create a Render Blueprint from it. Render reads `render.yaml` and sets up the API service.
2. In the `galini-api` service environment, set the prompted values:
   - `DATABASE_URL`: the Supabase session-pooler URL, with the password URL-encoded.
   - `SUPABASE_URL`: the project URL.
   - `SUPABASE_SERVICE_ROLE_KEY`: the server-side service role key. Never put this in Vercel or browser code.
   - `EVIDENCE_ENCRYPTION_KEY`: generate once with the command below. Keep a secure backup and do not rotate it while encrypted evidence exists.
3. Generate the evidence key locally from the backend directory:

   ```bash
   .venv311/bin/python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

4. Wait for the service health check at `/api/v1/health` to pass. Copy the service's `https://...onrender.com` URL.

The backend creates the tables on startup. The first deployment starts with a new cloud database; local SQLite accounts and local uploads are not copied automatically.

## 3. Deploy the frontend on Vercel

The frontend is a Next.js application in the `frontend` directory. The active configuration is `frontend/next.config.mjs`; it contains the `/api/*` rewrite and security headers. Do not add a second `next.config.*` file because duplicate configuration files can cause the rewrite to be ignored.

### Vercel dashboard deployment

1. Sign in to [Vercel](https://vercel.com) with GitHub.
2. Select **Add New -> Project** and import `zikra-abdusemed-cmd/Galini`.
3. Select the branch to deploy, normally `integration/all-branches` for the integrated MVP.
4. Set these project options:
   - **Framework Preset:** Next.js
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Install Command:** `npm install`
   - **Output Directory:** leave the default
5. Add this environment variable for Production, Preview, and Development:

   ```text
   API_PROXY_TARGET=https://galini.ethiodeploy.app
   ```

6. Click **Deploy**. Vercel will install the frontend dependencies and build the Next.js application.

### Vercel CLI alternative

From the repository root, authenticate and deploy interactively:

```powershell
cd C:\Users\PC\Desktop\galini
npx vercel login
npx vercel --cwd frontend
npx vercel --cwd frontend --prod
```

When prompted, link the project to the existing Vercel team/project or create a new project. Configure `API_PROXY_TARGET` in the Vercel dashboard; do not place API keys or backend service-role credentials in the frontend environment.

### After Vercel creates a domain

1. Copy the final Vercel origin, for example `https://galini-example.vercel.app`.
2. Add that exact origin, without a trailing slash, to the API's `GALINI_ALLOWED_ORIGINS` environment variable.
3. Restart/redeploy the API so the CORS configuration is loaded.
4. Keep `API_PROXY_TARGET` pointed at the live API, not at the Vercel domain. The browser should call `/api/...` on the Vercel origin and Next.js should proxy those requests to EthioDeploy.

## 4. Confirm the deployment

1. Open the Vercel URL and create a fictional test account.
2. Sign out and sign back in to confirm the database and cookies work.
3. Confirm `/api/v1/health` is reachable through the Vercel origin.
4. Test the assistant, evidence upload/hash/verification, support directory, safety plan, chat, privacy PIN lock/unlock, and quick exit.
5. Upload a **fictional test file**, download it, verify it, and remove it. Do not upload real survivor information or intimate content to this hackathon demo.
6. Confirm the database and private bucket remain within their free quotas. Keep the Supabase project active during the judging period.

The frontend is not considered deployed until the Vercel deployment URL is reachable and the API's `GALINI_ALLOWED_ORIGINS` contains that URL.

## Free-tier limits to plan around

- Render Free can sleep after 15 minutes without traffic and may take about a minute to wake. Its local filesystem is temporary, so the app is configured to keep database rows in Supabase and encrypted evidence in Supabase Storage.
- Supabase Free may pause a project after a week of low activity. It has no automatic backups on the free tier. A paused project can be restored, but the site may not be immediately ready if it has been idle.
- Vercel Hobby is intended for personal, non-commercial use.

These free services are suitable for a small judging demo, but they cannot guarantee always-on service or recovery from every provider failure. For an examiner experience with no cold starts, use a paid always-on API host. For recoverability, export the Supabase database and bucket before and after the judging period.
