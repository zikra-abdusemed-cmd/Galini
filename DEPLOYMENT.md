# Free hackathon deployment

This deployment keeps the existing FastAPI account system. Render hosts the API and PostgreSQL database; Supabase Storage holds encrypted evidence files; Vercel hosts the Next.js frontend. The browser talks to the API through the Next.js rewrite, so session cookies stay on the frontend origin.

## Supabase email authentication (staged rollout)

The API can delegate email/password identity and email verification to Supabase Auth while keeping Galini's server-side session cookie, CSRF protection, privacy lock, and per-user data ownership. Configure these Render variables to enable it:

- `SUPABASE_AUTH_ENABLED=1`
- `SUPABASE_AUTH_URL` (or reuse `SUPABASE_URL`, already used for evidence storage)
- `SUPABASE_ANON_KEY` (the publishable/anon key; never use the service role key for auth requests)
- `GALINI_PUBLIC_URL` set to the public frontend origin

In Supabase, enable email confirmation and add `${GALINI_PUBLIC_URL}/auth/callback` and `${GALINI_PUBLIC_URL}/reset-password` to allowed redirect URLs. The built-in email sender is limited to team addresses and currently 2 messages per hour; configure custom SMTP for real users. Email verification and Supabase Auth are available on the Free plan, but dependable delivery to arbitrary addresses requires an SMTP provider, which may charge separately.

Existing Galini users can migrate when they successfully authenticate with a Supabase account using the same email address. Galini preserves their existing user ID and private records, clears the legacy password hash, and records an account-link audit event; future password checks use Supabase. If Supabase Confirm Email is disabled, a successful signup/login is treated as verified. If it is enabled, signup waits for confirmation and Supabase rejects password login until the link is used. Demo persona login remains separate and controlled by `GALINI_DEMO_AUTH`.

> **Use exactly one API.** The website (Vercel `API_PROXY_TARGET`) and the Telegram webhook must point at the same API, `https://galini-api.onrender.com`, because each API deployment has its own database. Check with `curl -X POST <api>/api/v1/telegram/unlink`: the current API answers `401`. `/api/v1/health` also reports the deployed commit as `version`.

## 1. Create Supabase Storage

1. Create a Supabase project. The app uses it only for object storage; PostgreSQL is hosted on Render.
2. Create a **private** Storage bucket named `evidence-private`.
3. Keep the bucket private. The backend encrypts evidence before upload and uses the service role key server-side; the browser never receives that key.
4. Copy the project URL and service role key from Project Settings. Do not configure its database URL in Render.

Check Supabase's current object storage limits and inactivity policy before launch.

## 2. Deploy the API on Render

The active application uses the shared Galini session/auth system and expects these canonical variables. Do not use the legacy `ENVIRONMENT`, `SECRET_KEY`, or `SESSION_IDLE_MINUTES` names from older branches:

- `GALINI_ENV=production`
- `GALINI_DEMO_AUTH=0` (demo personas are off; startup seeds source-backed support listings and removes legacy demo listings)
- `GALINI_CHAT_KEY` (required in production; 32 random bytes base64url, protects chat, assistant guidance and consultation text)
- `GALINI_PUBLIC_URL`, `GALINI_SMTP_HOST`, `GALINI_SMTP_PORT`, `GALINI_SMTP_USER`, `GALINI_SMTP_PASSWORD`, `GALINI_SMTP_FROM`, `GALINI_SMTP_STARTTLS` (optional SMTP password-reset delivery; configure a verified sender and HTTPS frontend URL)
- `EVIDENCE_ENCRYPTION_KEY`: a Fernet key
- `DATABASE_URL`: a PostgreSQL URL; `postgres://` and `postgresql://` are normalized automatically
- `GEMINI_API_KEY`: optional; enables opt-in Amharic/English translation
- `GALINI_ALLOWED_ORIGINS`: the exact deployed frontend origin(s)

Keep `GALINI_CHAT_KEY` and `EVIDENCE_ENCRYPTION_KEY` backed up securely. Rotating either key without a migration makes existing encrypted data unreadable.

1. Push this repository to a Git provider and create a Render Blueprint from it. Render reads `render.yaml` and sets up the API service and `galini-db` PostgreSQL database in Frankfurt.
2. In the `galini-api` service environment, set the prompted values:
   - `SUPABASE_URL`: the project URL.
   - `SUPABASE_SERVICE_ROLE_KEY`: the server-side service role key. Never put this in Vercel or browser code.
   - `EVIDENCE_ENCRYPTION_KEY`: generate once with the command below. Keep a secure backup and do not rotate it while encrypted evidence exists.
3. Generate the evidence key locally from the backend directory:

   ```bash
   .venv311/bin/python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

4. Wait for the service health check at `/api/v1/health` to pass. Copy the service's `https://...onrender.com` URL.

The Blueprint connects the API to Render Postgres using its internal connection string. Back up an existing database before deploying this update, then run `alembic upgrade head` from `backend/` with the production database URL. Startup retains an MVP `create_all` compatibility fallback. Keep the existing `GALINI_CHAT_KEY` so legacy assistant and consultation text can be migrated and decrypted. The first deployment to a new cloud database starts empty; local SQLite accounts and local uploads are not copied automatically. Render Postgres plan availability, storage, expiry, and backup features vary by plan, so confirm the current terms in the Render dashboard before creating the database.

### Initial administrator account

There is no public or API path to create an administrator. After `alembic upgrade head`, provision the first admin once from a shell with access to the production `DATABASE_URL`:

```bash
cd backend
GALINI_ENV=production DATABASE_URL='<production database url>' \
  GALINI_ADMIN_EMAIL=admin@example.org \
  GALINI_ADMIN_PASSWORD='<a long random password>' \
  python -m app.provision_admin
```

The command prints `Admin account created` or `Admin account ... already exists`; it is safe to rerun and never resets passwords or promotes existing accounts. Sign in at `/login` with the email and password — admin accounts do not require email verification.

Recovery if the admin is locked out: there is no self-service admin recovery by design. Provision a second admin the same way only if the email differs, or reset the password directly in the database with the same `scrypt` hashing used by `app.core.security.hash_password`. Never store admin credentials in the repository or frontend configuration.

New accounts can sign in and use protected modules immediately; account email ownership is not checked. SMTP is only needed if password-reset links should be delivered. Password reset uses `GALINI_PUBLIC_URL` and the `GALINI_SMTP_*` settings. Guest `/guidance`, `/support-directory`, and `/emergency` pages remain public.

### Optional Galini Telegram bot

Telegram account access is disabled unless configured. To enable the bot:

1. Create a bot with Telegram's official BotFather and keep its bot token private.
2. In the Render `galini-api` environment, set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` (without `@`), and `TELEGRAM_WEBHOOK_SECRET` (a random 32-character-or-longer value containing only letters, digits, `_` or `-`). Optionally set `TELEGRAM_MEDIA_TTL_SECONDS` (default `300`, five minutes) to change how long bot chat messages stay visible. Never add these values to Vercel or frontend variables.
3. After the Render API is deployed, configure the Telegram webhook once from a trusted terminal, replacing the placeholders. The webhook URL is `https://YOUR-RENDER-HOST/api/v1/telegram/webhook`; Telegram needs the secret token header to match `TELEGRAM_WEBHOOK_SECRET`:

   ```bash
   curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     -d "url=https://YOUR-RENDER-HOST/api/v1/telegram/webhook" \
     -d "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
     --data-urlencode 'allowed_updates=["message","callback_query"]'
   ```

4. A user signs in to their Galini account in the browser once, chooses **Link my Telegram chat** in the Evidence Vault, then taps the link it shows (it opens the bot with the code attached), or sends `/link CODE` to the bot. The message containing the code is deleted from the chat immediately. The code expires after 10 minutes and links only a private chat. After linking, Telegram acts as an authenticated Galini channel for that account; the bot never asks for the Galini password.
5. In the bot, `/help` lists available actions. The bot registers its command menu with Telegram on startup.
   - Send a document, photo, video or audio file to add it to the Evidence Vault; a caption becomes the record title. Saved files appear in the website's Evidence Vault marked **Telegram** (the page reloads its list when you return to the tab, or use **Refresh list**). Files are encrypted and hashed using the same vault path as website uploads. Telegram's Bot API limits bot downloads to 20 MB, in addition to Galini's configured upload limit.
   - `/evidence` lists recent records; `/verify N` (or the Verify buttons) re-checks a stored file against its SHA-256 fingerprint and records the check in the custody history.
   - `/plan` walks through the digital safety plan one step at a time with Done / Not for me / Skip buttons; progress is shared with the Safety Plan page.
   - `/guide` offers the assistant's scenarios; any other text message is answered by the guidance assistant.
   - `/support [words]` lists support organizations, clearly labelling demonstration listings.
   - `/status` shows the linked account; `/unlink` disconnects the chat.
6. From the website, a user can choose **Send to Telegram** for an individual Vault file and confirm with their Galini password. Galini keeps its encrypted copy; Telegram receives a separate decrypted copy. The current Telegram Bot API upload limit is 50 MB.
7. **Automatic removal.** Every message in a bot chat — what the user sends (text or files), Galini's replies and buttons, and files Galini sends from the website — is deleted from the Telegram chat after `TELEGRAM_MEDIA_TTL_SECONDS` (five minutes by default). Pending removals are stored in the `telegram_chat_messages` table (message identifiers only, never content), so they still happen after a restart; a background task checks every 15 seconds. `/clear` removes every Galini chat message the bot can still delete. Telegram does not let bots delete messages older than 48 hours, and Telegram's own servers and the user's other devices are governed by Telegram's policies.

To unlink a Telegram chat, send `/unlink` in the bot or choose **Disconnect Telegram** in the Evidence Vault. The feature does not run unless Telegram credentials are present, so the existing Vault upload and download paths are unaffected.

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
   API_PROXY_TARGET=https://galini-api.onrender.com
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
4. Keep `API_PROXY_TARGET` pointed at the live API, not at the Vercel domain. The browser should call `/api/...` on the Vercel origin and Next.js should proxy those requests to the Render API. The rewrite is fixed at build time, so **redeploy the frontend after changing `API_PROXY_TARGET`**.

## 4. Confirm the deployment

1. Open the Vercel URL and create a fictional test account.
2. Sign out and sign back in to confirm the database and cookies work.
3. Confirm `/api/v1/health` is reachable through the Vercel origin.
4. Test the assistant, evidence upload/hash/verification, support directory, safety plan, chat, privacy PIN lock/unlock, and quick exit.
5. Upload a **fictional test file**, download it, verify it, and remove it. Do not upload real survivor information or intimate content to this hackathon demo.
6. Confirm the Render database and private bucket remain within their plan quotas. Keep the Supabase project active during the judging period.

The frontend is not considered deployed until the Vercel deployment URL is reachable and the API's `GALINI_ALLOWED_ORIGINS` contains that URL.

## Free-tier limits to plan around

- Render Free can sleep after 15 minutes without traffic and may take about a minute to wake. Its local filesystem is temporary, so database rows are stored in Render Postgres and encrypted evidence files in Supabase Storage.
- Supabase may pause a project after a week of low activity. Keep the project active while evidence storage is in use, and check the current backup and recovery options for the selected Render Postgres plan.
- Vercel Hobby is intended for personal, non-commercial use.

These services are suitable for a small judging demo, but they cannot guarantee always-on service or recovery from every provider failure. For an examiner experience with no cold starts, use a paid always-on API host. For recoverability, export the Render database and Supabase bucket before and after the judging period.
