# Development

This guide covers local development, tests, build checks, and safe database
work.

## Prerequisites

- Python 3.12+
- [uv](https://docs.astral.sh/uv/)
- Node.js 22+
- Docker (for the production image and optional local container)

## Backend

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

The API runs on **http://localhost:8000**.

Useful commands:

```bash
uv run pytest
uv run pytest -q
uv run ruff check .
uv run ruff format --check .
uv run ruff check --fix .
uv run ruff format .
```

The test suite creates an isolated SQLite database in a temporary directory and
refuses to clean a database outside that directory. It is safe to run against a
development checkout.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite UI runs on **http://localhost:5173** and proxies `/api` to
`http://localhost:8000`.

Override the proxy target if your API is elsewhere:

```bash
VITE_API_PROXY_TARGET=http://localhost:8001 npm run dev
```

Commands:

```bash
npm test               # Vitest
npm run test:watch
npm run build          # tsc -b && vite build — required validation
```

`npm run lint` is not currently configured (there is no `eslint.config.js`).
Use `npm run build` as the frontend quality gate.

## Environment

The backend reads settings from:

1. the project-root `.env`
2. `backend/.env` (overrides the root)

Credentials are not environment variables. The login is created from the UI and
stored in SQLite.

Common development overrides:

```env
DATABASE_URL=sqlite:///./data/app.db
ENVIRONMENT=development
AUTH_SESSION_TTL_MINUTES=720
AUTH_SESSION_IDLE_MINUTES=60
AUTH_MAX_LOGIN_ATTEMPTS=5
AUTH_LOGIN_WINDOW_SECONDS=300
AUTH_COOKIE_SECURE=false
```

`ENVIRONMENT=production` disables `/docs`, `/redoc`, and `/openapi.json`, and
defaults cookies to Secure.

## Docker

Build and run the production image:

```bash
docker compose up --build -d
docker compose logs -f app
```

The build runs frontend tests/build and backend lint/format/tests. A failure
stops the image, so a broken change cannot silently replace a healthy container.

Verify:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/api/v1/auth/status
curl http://localhost:8000/
curl http://localhost:8000/settings
```

The last two should return the SPA HTML, not 404.

## Project layout

```text
backend/
  app/
    api/
      assets.py       asset CRUD + valuation
      entries.py      buy/sell/deposit/withdrawal/interest writes and validation
      cash.py         cash deposit/withdraw
      fd.py           fixed-deposit summaries
      retirement.py   PF/PPF/NPS summaries
      dashboard.py    summary, allocation, trend, returns, XIRR
      owners.py       owner CRUD
      auth.py         status, setup, login, logout
      sync.py         market-data sync
      search.py       stock/fund search
    core/
      config.py       settings
      security.py     cookies, CSRF, session settings validation
      passwords.py    scrypt hashing and password validation
      asset_types.py  asset/category enums
      entry_types.py  entry types
      gold.py         purity and rate symbols
      middleware.py   auth + security headers
      validators.py   date/value validation
    services/
      cash.py         ledger, cost basis, holdings
      valuation.py    per-asset current value
      xirr.py         money-weighted return
      cagr.py         CAGR/absolute scopes
      snapshots.py    net-worth history
      xirr_history.py daily XIRR history
      fd.py           fixed deposits
      retirement.py   PF/PPF/NPS
      gold.py         gold invoice calculations
      gold_rates.py   Joyalukkas rates
      market_data.py  Yahoo/MFAPI sync
      users.py        DB-backed login
      owners.py       owner labels
    models.py         SQLModel tables
    schemas.py        Pydantic schemas
    db.py             engine, sessions, migrations
    main.py           app, routers, scheduler, SPA mount
  tests/
    conftest.py       isolated DB + auth seeding
    test_*.py         API and scenario tests
  scripts/
    backup.py         JSON export
    restore.py        JSON restore
  data/app.db         live SQLite database (never commit)
frontend/
  src/
    api/              fetch client + React Query hooks
    components/       UI primitives, charts, forms
    pages/            Dashboard, Assets, Cash, FD, Retirement, Transactions, Settings
    lib/              currency/date/domain helpers
    types/            shared API types
  public/             favicon and static assets
docs/                 user, self-hosting, architecture, development, FAQ
docs/images/          README screenshots (demo data only)
Dockerfile            one-container production build
docker-compose.yml    self-hosting
```

## Conventions

- Match the existing style; run Ruff for Python and the production build for
  TypeScript.
- Keep API schemas in `schemas.py`; keep domain math in `services/`.
- Reuse UI primitives from `components/ui/` and `cn()` from `lib/utils.ts`.
- Keep Recharts `isAnimationActive={false}` for deterministic rendering.
- Preserve the fixed header, lazy routes, Suspense fallback, page-in animation,
  and skeletons.
- Use currency/date helpers instead of formatting inline.
- Do not add demo data to the live database.
- Do not keep generated artifacts (`frontend/dist`, `backend/app/static`,
  `*.tsbuildinfo`, `__pycache__`, `.pytest_cache`, `.ruff_cache`) in the tree.

## Adding an asset type

A new type usually touches:

1. `backend/app/core/asset_types.py` — enum, category mapping, special groups.
2. `backend/app/schemas.py` — validation and response shape.
3. `backend/app/services/valuation.py` — current value and price source.
4. `backend/app/services/cash.py` — holdings, cost basis, cash rules.
5. `backend/app/api/entries.py` — allowed entry types and validation.
6. `backend/app/api/dashboard.py` — portfolio/retirement scope if relevant.
7. `frontend/src/types/index.ts` and `frontend/src/lib/assetTypes.ts` — labels.
8. `frontend/src/components/AssetForm.tsx` — form fields and payload.
9. Tests for creation, valuation, cash effects, and report totals.
10. README/docs updates.

## Data safety

The live database is `backend/data/app.db`. Treat it as production data.

- Never delete, reset, seed, or bulk-update it.
- Never run `scripts/restore.py` against it without an explicit backup and
  confirmation.
- Never run `docker compose down -v`.
- For experiments, copy the database to a throwaway file and point
  `DATABASE_URL` at the copy:

```bash
cp backend/data/app.db backend/data/test.db
cd backend
DATABASE_URL=sqlite:///./data/test.db uv run uvicorn app.main:app --reload
```

Delete the throwaway file when done.

- Tests use their own temporary database and refuse to clean a database outside
  the pytest temp directory.
- Do not capture screenshots of a real portfolio for public documentation. The
  screenshots in this repository use a fictional demo.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| API returns 401 | Sign in; the session may have expired |
| Mutations return 403 | Missing or stale `X-CSRF-Token` |
| Setup screen is missing | A user already exists; sign in |
| Database is locked | Stop the running container before inspecting/copying |
| Frontend build fails | Fix TypeScript errors; `npm run build` is the gate |
| Backend tests fail on a DB URL | The fixture only cleans paths containing `portfolio-tests-` |
| Vite proxy can't reach API | Start the backend on port 8000 or set `VITE_API_PROXY_TARGET` |

## Related docs

- [Architecture](ARCHITECTURE.md)
- [Self-hosting](SELF-HOSTING.md)
- [Using WealthLedger](USAGE.md)
