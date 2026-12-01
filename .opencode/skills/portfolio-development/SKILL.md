---
name: Portfolio Development
description: Use when changing the portfolio tracker backend, React UI, API, dashboard, assets, entries, sync, or search.
---

# Portfolio Development

## Stack

- Backend: Python 3.12, FastAPI, SQLModel, SQLite (`backend/`)
- Frontend: React 18, TypeScript, Vite, Tailwind CSS, Recharts, TanStack Query (`frontend/`)
- API prefix: `/api/v1`. Health: `/health`.

For database or test-data changes, also load `portfolio-data`.

## Layout

```text
backend/app/
├── main.py          # app, routers, SPA static fallback
├── models.py        # SQLModel tables
├── schemas.py       # API schemas
├── db.py            # engine/session
├── api/             # assets, entries, dashboard, sync, search
├── core/config.py   # settings
└── services/        # market_data, xirr, snapshots

frontend/src/
├── api/             # fetch client + React Query hooks
├── components/      # UI primitives, charts, forms, skeletons
├── pages/           # Dashboard, AssetList, AssetFormPage, AssetView, Transactions
├── lib/utils.ts     # currency/date/relative-time helpers
├── App.tsx          # fixed header, lazy routes, progress bar, error boundary
└── index.css        # theme tokens, background, animations
```

## Commands

```bash
# Backend
cd backend
uv sync
uv run uvicorn app.main:app --reload
uv run pytest
uv run ruff check . && uv run ruff format --check .

# Frontend
cd frontend
npm install
npm run dev
npm run build        # REQUIRED validation (tsc + vite)
```

- `npm run lint` fails because there is no `eslint.config.js`; use `npm run build`.
- Run only one Vite dev server at a time.
- Vite proxies `/api` to `http://localhost:8000`; override with `VITE_API_PROXY_TARGET`.

## Domain rules

- **Total Portfolio** = stocks + mutual funds + fixed deposits + liquid funds + arbitrage funds. Retirement accounts are excluded.
- **Fixed deposits** have a dedicated `/fd` page and multiple FDs. Each FD stores principal, start date, tenure and annual interest rate in `asset.details`. Principal debits Cash, withdrawals credit Cash, and interest entries grow the FD balance. FD current value = principal + interest − withdrawals.
- **Net Worth** = all assets, including Cash and the PF/PPF/NPS retirement balances.
- **XIRR** uses stocks + mutual funds + physical gold. Each entry is an outflow on its date; current market/NAV value is the inflow today. Gold is valued at the latest 14K/18K/22K/24K rate per gram (14K/18K derived from the 24K board rate) plus any diamond value held at invoice cost. Retirement accounts are excluded. Scopes: portfolio, equity (non-gold funds), and gold (physical gold + gold ETFs/funds).
- **Gold asset types:** `physical_gold` (coin/bar), `gold_jewellery`, and `diamond_jewellery`. All use gold purity/rates and count in the gold category.
- **Gold purchase invoice:** every monetary component is optional — direct gold value or rate, wastage as percent/grams/amount, making charge flat or per gram, multiple diamond/stone lines by rate or value, setting charge, discount, GST as percent/amount, and a total-paid override. Store name is stored per purchase. Gold + net diamond value counts in the asset; wastage, making charge, setting charge and GST are cash costs. A discount reduces the diamond/stone value first. Backdated gold purchases never move Cash; only today/yesterday purchases do.
- **Owners** are stored in SQLite and managed from the Settings page; the first owner is the default. Existing `asset.owner` values seed the table on upgrade. Owner is a display/grouping label only, not authentication. Every asset stores one owner. There is no Joint option.
- **Login** is a single DB-backed account created from the first-run setup screen. There are no `AUTH_USERNAME`/`AUTH_PASSWORD` env vars; passwords are stored as scrypt hashes.
- **Retirement accounts** (PF, PPF, NPS) are created per owner and scheme and each account has its own page like Cash. PF entries carry employee, employer and pension amounts. PPF is a 15-year balance account: contributions always debit Cash, withdrawals always credit Cash, interest is entered on 31 March, and maturity is 15 years after the first contribution. NPS is market-linked like a mutual fund: entries store units and NAV, current value = units × latest NAV, and interest entries are not allowed. NPS cash linkage is optional. All support withdrawals. They count in net worth only; the dashboard retirement total is combined across owners.
- **CAGR** annualizes current market value against net invested capital from the first purchase in each scope. Holdings of one year or less show **absolute return** instead of annualizing a short period.
- Entry history is accumulated (`date`, `value`, `units`).
- Stock search uses Yahoo Finance; mutual fund search uses MFAPI.in.
- Sync is triggered by the header `SyncButton`; a scheduler also runs daily at 09:00.
- Transactions are newest first.

## Frontend conventions

- Fixed header (`fixed inset-x-0 top-0 z-50`); main content uses `pt-24`.
- Keep lazy routes, `Suspense`, `RouteProgress`, page-in animation, and skeletons.
- Reuse `components/ui/` and `cn()` from `lib/utils.ts`; reuse currency/date helpers.
- Recharts must keep `isAnimationActive={false}` — animations caused blank charts in headless rendering.
- Assets page: floating `+` opens the Add modal; Edit edits asset details only; View manages entry history.
- Preserve existing dates when editing; validate entry date and value.
- Theme: indigo/emerald, Inter, emerald gains, rose losses.

## Checklist

1. Read related files and match existing patterns.
2. Run `uv run ruff check .` for backend changes.
3. Run `npm run build` for frontend changes.
4. Verify through the single production server, not only the Vite dev server.
5. Do not keep `frontend/dist`, `backend/app/static`, `*.tsbuildinfo`, `__pycache__`, `.pytest_cache`, or `.ruff_cache`.
6. Do not reintroduce spec-kit/specify files.
