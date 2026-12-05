# Local Evidence Vault demonstration

Use fictional accounts and files. This procedure binds both processes to loopback and keeps the database, private files and checkpoints outside the app's default data directory.

## Windows PowerShell startup

From the repository root, install the existing dependencies if needed.

```powershell
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
```

In the backend terminal, start a fresh isolated demo. Run this block from the repository root. The new folder is intentionally unique, so the command cannot overwrite an earlier database.

```powershell
$repo = (Get-Location).Path
$python = Join-Path $repo '.venv/Scripts/python.exe'
$demo = Join-Path ([IO.Path]::GetTempPath()) ('galini-fictional-demo-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path (Join-Path $demo 'checkpoints') | Out-Null
# Clear inherited Galini, database, storage, and external-provider configuration for this process.
Get-ChildItem Env: | Where-Object Name -match '^(GALINI_|EVIDENCE_|SUPABASE_|GEMINI_|ANTHROPIC_|TELEGRAM_|DATABASE_URL$)' |
    ForEach-Object { Remove-Item ('Env:' + $_.Name) }
$env:GALINI_ENV = 'dev'
$env:GALINI_DEMO_AUTH = '1'
$env:GALINI_ALLOWED_ORIGINS = 'http://localhost:3310,http://127.0.0.1:3310'
$env:DATABASE_URL = 'sqlite:///' + (Join-Path $demo 'demo.db').Replace('\','/')
$env:GALINI_DEV_KEY_DIR = Join-Path $demo 'keys'
$env:GALINI_UPLOAD_DIR = Join-Path $demo 'uploads'
$env:EVIDENCE_STORAGE_BACKEND = 'local'
$env:EVIDENCE_CHECKPOINT_DIR = Join-Path $demo 'checkpoints'
$env:EVIDENCE_ENCRYPTION_KEY, $env:EVIDENCE_AUDIT_INTEGRITY_KEY = & $python -c "import secrets; from cryptography.fernet import Fernet; print(Fernet.generate_key().decode()); print(secrets.token_hex(32))"
Set-Location $demo
& $python -m uvicorn app.main:app --app-dir (Join-Path $repo 'backend') --host 127.0.0.1 --port 8310
```

In a separate terminal from the repository root:

```powershell
$env:API_PROXY_TARGET = 'http://127.0.0.1:8310'
Set-Location frontend
npm.cmd run dev -- --hostname 127.0.0.1 --port 3310
```

For a production-mode frontend on the same local ports, run `npm.cmd run build` and then `npm.cmd run start -- --hostname 127.0.0.1 --port 3310` instead of the dev command. Keep `API_PROXY_TARGET` set in both processes.

Open `http://localhost:3310/evidence`. Register with a fictional email and a disposable password for sensitive Vault actions. Leave Telegram, AI providers, and SMTP disabled or mocked. The backend health and API docs are at `http://127.0.0.1:8310/api/v1/health` and `http://127.0.0.1:8310/api/v1/docs`. Use the same host spelling throughout so cookies stay on the expected origin. These commands generate ephemeral keys. To reopen the same demo database after closing the terminal, keep its keys in separately protected local storage outside Git.

## Checkpoint demonstration

Create a fictional account, save an evidence record, and use the authenticated `GET /api/v1/auth/me` response to get the account ID. In the backend terminal, stop Uvicorn with Ctrl+C so the same environment variables remain available, then run:

```powershell
$env:PYTHONPATH = Join-Path $repo 'backend'
& $python -m app.modules.evidence.checkpoints '<owner-uuid>'
& $python -m uvicorn app.main:app --app-dir (Join-Path $repo 'backend') --host 127.0.0.1 --port 8310
```

Open **Custody history** for that record and look for checkpoint verification. Re-authenticate again before exporting if needed. The demo checkpoint directory shows how verification works. It shares the developer's local permissions and provides no independent protection against that account. Production needs separately protected storage and a managed, separate integrity key.

## Repeatable browser checks

1. Open the Vault URL in a private window and confirm that it redirects to sign-in. Register a fictional account and navigate to the Vault. Watch for a loading indicator and confirm the initial empty state.
2. Save a small fictional TXT upload under **Chat / message**, then save a text-only record with no file. Try each category. Use **Details** to confirm the category, notes, source and incident date. Check that the file field clears after save. Try a disallowed file and confirm the error.
3. Verify the uploaded file against the same file and then modified bytes. Confirm the match and mismatch messages. Cancel the first original-download confirmation, then retry. If the app requests a password, submit it. Compare the downloaded file's SHA-256 with the original using `Get-FileHash -Algorithm SHA256`.
4. Open custody history. Select one record and export a ZIP, select two and export another ZIP, then export a standalone PDF. For each ZIP, extract to a private directory and compare every payload hash to `manifest.json`. Check that text-only records have a JSON snapshot and no original-file digest.
5. Save and clear a retention preference, then delete a disposable record. Each action has a confirmation. The Vault requests the password when the server requires a new confirmation, and can reuse a still-valid recent verification. Sign in as a second fictional account and confirm the first account's records are absent. The automated suite covers API ownership, CSRF, locked and expired sessions, and corruption scenarios.
6. Repeat the key controls at a narrow viewport. Check text wrapping, keyboard access, and dialog dismissal. The automated browser smoke test checks layout bounds and control behavior. It does not replace a full accessibility audit.
7. Expand **SHA-256 hash**, select **Copy hash**, and compare the clipboard value with the manifest. Check that **Clear selection** disables both package export buttons. Test a direct protected URL with a missing or expired session and confirm it redirects before showing the protected page. Lock a valid session and confirm that the unlock dialog is available while record content is hidden.

## Deployment gates

Use HTTPS with secure cookies and a private upload directory. Validate migrations and concurrent writes on live PostgreSQL. Configure protected checkpoints, decide on audit and backup retention, and schedule the local expiry command only after reviewing its dry-run output. Align ingress upload limits with app limits and decide whether deployment requires malware scanning. Deletion cannot erase downloaded copies or backups. A hash match does not establish authenticity or legal admissibility.

## Verified locally

- The pre-integration overhaul snapshot passed 220 backend tests and 33 frontend tests, TypeScript, and a clean production build. The Phase 6 focused backend run passed 23 tests. ESLint was unavailable. Rerun against the integrated tree before presenting it.
- Chrome against the production build verified redirects on all six protected routes, invalid and expired sessions, and hidden evidence while locked. The focused check also exercised unlock, hash copy and comparison, selection clearing, export re-authentication, and the mobile retention dialog. The earlier full Chrome run covered single and multiple ZIP exports, PDF and manifest downloads, checkpoint history, and deletion.
- A temporary loopback FastAPI instance passed HTTPS with a locally generated certificate trusted only by the test client. Secure session and CSRF cookies were verified. The normal frontend demo remains HTTP on loopback. Production still needs browser-facing TLS and deployment cookie configuration.
