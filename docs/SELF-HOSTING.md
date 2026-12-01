# Self-hosting WealthLedger

WealthLedger is designed to run as a single Docker container on a machine you
control. This guide covers deployment, configuration, backups, restores,
HTTPS, and recovery.

## Requirements

- Docker with Compose (Docker Desktop on Windows and macOS).
- Port `8000` available, or a reverse proxy in front of it.
- A directory for `backend/data` that the container can write to.

Nothing else is required. There is no external database, Redis, message
broker, or cloud account.

## Quick start

```bash
git clone <your-fork-url> wealthledger
cd wealthledger

docker compose up --build -d
docker compose ps
```

Open **http://localhost:8000**.

The first launch shows **Create your account**. Create the login and the first
owner label. The setup screen is disabled once the account exists.

Check health:

```bash
curl http://localhost:8000/health
# {"status":"ok"}
```

Stop the app:

```bash
docker compose down
```

Your data stays in `backend/data/app.db`.

## How it is built

The Docker build runs:

1. `npm ci`, frontend tests, and the production Vite build.
2. Backend dependency sync, Ruff lint/format checks, and the pytest suite.
3. A final image with Python, the virtualenv, the FastAPI app, and the built
   SPA in `app/static`.

The image runs as a non-root `appuser`. The container serves both the UI and the
API on port `8000`; there is no nginx service.

## Data location

```text
backend/data/app.db
```

Inside the container:

```text
/app/data/app.db
```

Compose bind-mounts `./backend/data` to `/app/data`. This keeps the database on
the host, where it is easy to back up.

On Linux, the container user must be able to write the directory. If the app
cannot create or update the database, fix ownership:

```bash
sudo chown -R 1000:1000 backend/data
```

The image's `appuser` uses UID/GID `1000` by default.

## Configuration

Environment variables are optional. The defaults are designed for a private
single-container deployment.

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/app.db` | Compose sets `sqlite:////app/data/app.db` |
| `ENVIRONMENT` | `development` | `production` disables `/docs`, `/redoc`, and `/openapi.json` |
| `AUTH_SESSION_TTL_MINUTES` | `720` | Absolute session lifetime |
| `AUTH_SESSION_IDLE_MINUTES` | `60` | Idle timeout |
| `AUTH_MAX_LOGIN_ATTEMPTS` | `5` | Failed attempts allowed per IP |
| `AUTH_LOGIN_WINDOW_SECONDS` | `300` | Rate-limit window |
| `AUTH_COOKIE_SECURE` | `true` in production | Set `false` only for trusted plain HTTP |

There are **no credential variables**. The login is created from the UI and
stored in SQLite.

### `.env`

Copy `.env.example` to `.env` only if you want to override session behaviour:

```bash
cp .env.example .env
```

`.env` is ignored by Git and by the Docker build context.

## Backups

### Stop-and-copy (simplest)

```bash
docker compose down
mkdir -p backend/data/backups
cp backend/data/app.db "backend/data/backups/app-$(date +%Y%m%d-%H%M%S).db"
docker compose up -d
```

On Windows PowerShell:

```powershell
docker compose down
New-Item -ItemType Directory -Path .\backend\data\backups -Force | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
Copy-Item .\backend\data\app.db ".\backend\data\backups\app-$stamp.db"
docker compose up -d
```

Verify the copy:

```bash
python - <<'PY'
import sqlite3
c = sqlite3.connect("backend/data/backups/app-YYYYMMDD-HHMMSS.db")
print(c.execute("PRAGMA integrity_check").fetchone()[0])
c.close()
PY
```

### Online backup (while running)

SQLite's backup API produces a consistent copy without stopping the app:

```python
import sqlite3
src = sqlite3.connect("file:backend/data/app.db?mode=ro", uri=True)
dst = sqlite3.connect("backend/data/backups/app-online.db")
src.backup(dst)
dst.close()
src.close()
```

`VACUUM INTO` is another option if the `sqlite3` CLI is installed:

```bash
sqlite3 backend/data/app.db "VACUUM INTO 'backend/data/backups/app-vacuum.db';"
```

### JSON export

The development scripts can export portfolio data as JSON:

```bash
cd backend
uv run python scripts/backup.py     # writes portfolio_backup.json
```

This export contains assets, entries, portfolio snapshots, and market-data
cache. It does **not** contain the login account. The SQLite file remains the
authoritative backup.

## Restore

### Restore a database file

```bash
docker compose down
mkdir -p backend/data/backups
cp backend/data/app.db "backend/data/backups/pre-restore-$(date +%Y%m%d-%H%M%S).db"
cp "backend/data/backups/app-YYYYMMDD-HHMMSS.db" backend/data/app.db
docker compose up -d
```

Verify:

```bash
curl http://localhost:8000/health
```

### Restore the JSON export

```bash
cd backend
uv run python scripts/restore.py
```

`restore.py` **replaces portfolio data**. It:

- keeps the login account,
- rebuilds owner labels from the restored assets,
- clears derived XIRR history so it can be rebuilt from entries,
- calls the additive schema migration before writing.

Always stop the app and back up `app.db` first. Never run restore against a
database you have not backed up.

## Upgrades

```bash
git pull
docker compose up --build -d
docker compose logs -f app
```

The application uses additive SQLite migrations at startup. Existing tables and
rows are preserved. The build fails if backend lint/format/tests or the frontend
build fail, so a broken release does not replace a healthy image.

Back up `backend/data/app.db` before every upgrade.

## HTTPS and reverse proxy

If the app is reachable beyond `localhost`, terminate TLS at a reverse proxy.
Keep the container bound to localhost or a private interface.

### Caddy

```caddy
wealth.example.com {
    reverse_proxy 127.0.0.1:8000
}
```

Set `AUTH_COOKIE_SECURE=true` (the production default). The app already sets
HSTS when it sees HTTPS or `X-Forwarded-Proto: https`, plus CSP, frame
protection, and other security headers.

### nginx

```nginx
server {
    listen 443 ssl;
    server_name wealth.example.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Do not expose port `8000` directly to the internet.

## Security

WealthLedger includes:

- A single DB-backed login created on first launch.
- Salted `scrypt` password hashes.
- HttpOnly, SameSite session cookies.
- CSRF tokens on every mutating request.
- Login throttling by client IP.
- CSP, HSTS, frame protection, referrer policy, and `no-store` API responses.
- No telemetry and no third-party analytics.

Checklist:

- [ ] Complete the first-run setup before exposing the app.
- [ ] Use a long, unique password.
- [ ] Put the app behind HTTPS if it is not localhost-only.
- [ ] Keep `backend/data/app.db` backed up and private.
- [ ] Keep `.env` out of Git.
- [ ] Do not run multiple app containers against the same SQLite file.
- [ ] Review the backup/restore steps before changing data.

### Password reset

There is currently no in-app password reset. If you forget the password, reset
the login while keeping the portfolio:

```bash
docker compose stop app
mkdir -p backend/data/backups
cp backend/data/app.db "backend/data/backups/pre-password-reset-$(date +%Y%m%d-%H%M%S).db"

docker compose run --rm --no-deps app python -c \
  "import sqlite3; c=sqlite3.connect('/app/data/app.db'); c.execute('DELETE FROM user'); c.commit(); c.close()"

docker compose start app
```

The setup screen appears again. Assets, entries, owners, and snapshots are
untouched, but the old session cookies are invalid. Back up first.

## Running a sandbox instance

To try changes without touching your live data, run a second container on a
different port with a **separate** data directory:

```bash
mkdir -p backend/data-sandbox
cp backend/data/app.db backend/data-sandbox/app.db

# The image name comes from your Compose project (run `docker compose images`).
docker run -d --name wealthledger-sandbox \
  -p 8001:8000 \
  -e DATABASE_URL=sqlite:////app/data/app.db \
  -e ENVIRONMENT=production \
  -e AUTH_COOKIE_SECURE=false \
  -v "$PWD/backend/data-sandbox:/app/data" \
  wealthledger-app:latest
```

Open **http://localhost:8001**. Stop and remove it with:

```bash
docker stop wealthledger-sandbox
docker rm wealthledger-sandbox
```

Never point two running containers at the same SQLite file.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `port is already allocated` | Change the host port in `docker-compose.yml` or stop the other process |
| `permission denied` on the database | `chown -R 1000:1000 backend/data` (Linux) |
| App exits on startup | Check `docker compose logs app`; session settings must be positive |
| Healthcheck fails | `curl http://localhost:8000/health`; check logs and port |
| Database is locked | Stop the container before copying or inspecting the file |
| Market prices stopped updating | Run **Sync**; check outbound access to Yahoo/MFAPI/Joyalukkas |
| Setup screen is gone | An account exists; sign in. See password reset above if needed |
| Login redirects back to sign-in | Cookies may be blocked; check HTTPS and `AUTH_COOKIE_SECURE` |

Useful commands:

```bash
docker compose ps
docker compose logs -f app
docker compose restart app
curl http://localhost:8000/health
curl http://localhost:8000/api/v1/auth/status
```

`/api/v1/auth/status` is public and returns whether setup is still required.

## Where to go next

- [Using WealthLedger](USAGE.md)
- [Architecture](ARCHITECTURE.md)
- [FAQ](FAQ.md)
