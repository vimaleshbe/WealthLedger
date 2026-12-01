# Architecture

WealthLedger is a single-container application: FastAPI serves the API and the
built React SPA, and SQLite stores the portfolio. This document explains how the
pieces fit together.

## System overview

```mermaid
flowchart LR
    Browser["React SPA\nDashboard, Assets, Cash, FD, Retirement"] -->|"/api/v1"| API["FastAPI\nsession + CSRF middleware"]
    API --> Services["Domain services\ncash, valuation, XIRR, CAGR, FD, retirement, gold"]
    Services --> DB[("SQLite\nasset, asset_entry, user, owner,\nsnapshots, market data")]
    API --> Static["app/static\nbuilt SPA"]
    Scheduler["APScheduler\n09:00 daily"] --> Market["Yahoo Finance\nMFAPI.in\nJoyalukkas"]
    Scheduler --> DB
    Services --> Market
```

- **One process** serves the UI and the API on port `8000`.
- **SQLite** is the source of truth.
- **Derived data** (portfolio snapshots, XIRR points) is rebuilt from entries.
- **Market data** is cached so page views do not block on external providers.
- **Sessions** are in process memory. This is intentional for a single-user,
  single-container deployment.

## Runtime components

| Layer | Location | Responsibility |
| --- | --- | --- |
| SPA | `frontend/src` | React 18, TypeScript, Tailwind, Recharts, TanStack Query |
| API | `backend/app/api` | Routers for assets, entries, cash, FD, retirement, dashboard, owners, auth, sync, search |
| Domain services | `backend/app/services` | Ledger, valuation, XIRR, CAGR, snapshots, FD, retirement, gold, market data |
| Core | `backend/app/core` | Settings, asset/entry enums, gold rules, security, middleware, validators |
| Models | `backend/app/models.py` | SQLModel tables |
| Schemas | `backend/app/schemas.py` | Pydantic request/response contracts |
| Database | `backend/app/db.py` | SQLite engine, sessions, additive migrations |
| Scheduler | `backend/app/main.py` | Daily market sync and XIRR snapshot at 09:00 |

## Request lifecycle

1. FastAPI receives a request.
2. `SecurityMiddleware` checks the session cookie for `/api/v1` routes, except
   the public auth endpoints.
3. Unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) require `X-CSRF-Token`.
4. The route validates the request with Pydantic.
5. Services read/write through a SQLModel session.
6. Mutations validate cash, holdings, FD/retirement balances, and then commit.
7. Snapshot and XIRR history rebuilds run when needed.
8. Response headers add `no-store` for APIs and security headers for all routes.

## Data model

```mermaid
erDiagram
    ASSET ||--o{ ASSET_ENTRY : has
    ASSET {
        int id PK
        string owner
        string name
        string asset_type
        string category
        string symbol
        json details
        string notes
    }
    ASSET_ENTRY {
        int id PK
        int asset_id FK
        string date
        float value
        float units
        string entry_type
        bool affects_cash
        float cash_value
        json details
        string notes
    }
    USER {
        int id PK
        string username
        string password_hash
        bool is_active
        datetime last_login_at
    }
    OWNER {
        int id PK
        string name
        int sort_order
    }
    PORTFOLIO_SNAPSHOT {
        int id PK
        string date
        float total_value
    }
    XIRR_SNAPSHOT {
        int id PK
        string date
        float xirr
    }
    MARKET_DATA_CACHE {
        int id PK
        string asset_type
        string symbol
        float price
        datetime fetched_at
        string source
    }
```

### `asset`

An asset is one holding or balance account.

- `asset_type` is one of stock, mutual fund, fixed deposit, liquid fund,
  arbitrage fund, NPS, PPF, PF, cash, bank balance, physical gold, gold
  jewellery, diamond jewellery, or real estate.
- `category` is derived from the type and used for allocation.
- `details` is a JSON blob for type-specific metadata: FD terms, gold purity,
  property documentation, and similar.
- `owner` links the asset to an owner label.

### `asset_entry`

An entry is a dated event in the ledger.

| Field | Meaning |
| --- | --- |
| `date` | ISO date used for ordering and returns |
| `value` | Cost basis, balance amount, or contribution value |
| `units` | Units, grams, or `1` for balance accounts |
| `entry_type` | `buy`, `sell`, `deposit`, `withdrawal`, or `interest` |
| `affects_cash` | Whether this entry moves the cash ledger |
| `cash_value` | Actual cash amount when it differs from `value` |
| `details` | Purchase-specific breakdown (gold invoice, PF components, NPS NAV, etc.) |

### Derived tables

- `portfolio_snapshot` stores the cumulative net-worth effect by date.
- `xirr_snapshot` stores one XIRR point per day.
- `market_data_cache` stores the latest price/NAV or gold rate and its source.

## Ledger rules

The cash balance is derived, not stored:

```text
cash = sum(deposits) + sum(sale proceeds) - sum(withdrawals) - sum(purchase cash outflows)
```

Only entries with `affects_cash=True` participate.

### Cash effects

| Entry | Cash effect |
| --- | --- |
| Cash deposit | `+value` |
| Cash withdrawal | `-value` |
| Buy (cash-linked) | `-cash_value` |
| Sell | `+cash_value` |
| Interest | `0` |
| Legacy entry (`affects_cash=False`) | `0` |

### Cost basis

Sales use a moving average:

1. Walk entries in date order.
2. Add buy value and units.
3. On a sale, compute average cost = cost / units.
4. Store the sale's cost basis in `value` and reduce the remaining cost.
5. If a sale has no `cash_value`, use its cost basis.

When a backdated entry changes, later sales are recalculated so invested value
and realised gains stay consistent.

### Validation

The API rejects:

- selling more units than were held on that date,
- NPS redemptions above units held,
- FD or retirement withdrawals above the balance,
- cash below zero,
- negative/zero values and units,
- invalid owners or gold purity.

## Valuation

| Asset kind | Current value |
| --- | --- |
| Stock / mutual fund | Units × cached price or NAV; falls back to cost if no price |
| Fixed deposit | Principal + interest − withdrawals |
| Physical gold | Grams × cached purity rate + diamond value |
| Gold/diamond jewellery | Same as gold, with invoice diamond value |
| Real estate | Invested cost basis |
| Bank balance | Invested balance |
| NPS | Units × latest NAV |
| PF / PPF | Contributions + interest − withdrawals |
| Cash | Derived cash balance |

## Returns

### XIRR

XIRR is the money-weighted annualized return. Each buy is an outflow on its
date, each sell is an inflow, and the current market value is an inflow today.
Late or early flows therefore carry the right weight.

Scopes:

- **Portfolio** — stocks, mutual funds, and gold.
- **Equity** — stocks and non-gold mutual funds.
- **Gold** — physical gold plus gold ETFs/funds.

Retirement accounts are excluded.

### CAGR vs absolute return

For a scope with more than one year of history:

```text
CAGR = (current value / net invested) ^ (365.25 / days) - 1
```

For a shorter history the app shows absolute return:

```text
absolute = current value / net invested - 1
```

Annualizing a few weeks of performance produces misleading numbers, so the app
does not do it.

### Snapshots

- `portfolio_snapshot` is rebuilt from all entries after a mutation.
- `xirr_snapshot` is recorded daily and can be rebuilt for historical points.
- Backdated non-cash entries trigger an XIRR history rebuild.

## Market data

| Source | Used for |
| --- | --- |
| Yahoo Finance chart API | Stock prices and daily history |
| MFAPI.in | Mutual-fund/liquid/arbitrage NAVs and history |
| Joyalukkas GraphQL | 22K/24K gold board rates |

- Cached values avoid a provider round-trip on every page view.
- Gold rates are cached for 12 hours; 14K/18K are derived from 24K.
- A failed fetch keeps the last cached value.
- The daily scheduler runs at 09:00 and records an XIRR point.
- The header **Sync** button triggers the same sync on demand.

## Authentication and sessions

- One `user` row created from the first-run setup screen.
- Passwords hashed with salted `scrypt`; plaintext is never stored.
- `SessionStore` keeps sessions in process memory with absolute and idle
  timeouts.
- The session cookie is HttpOnly, SameSite=Lax, and Secure in production.
- CSRF tokens are required on unsafe methods.
- Login throttling is keyed by client IP.
- Setup is public only while `user` is empty, then permanently disabled.

See [Self-hosting: security](SELF-HOSTING.md#security) for operational guidance.

## Owners

Owners are labels, not identities.

- `owner` table stores name and sort order.
- Existing `asset.owner` values seed the table on upgrade.
- The first owner is the default for new assets.
- Renaming updates every asset with the old name.
- Deleting is blocked while assets still use the owner.

## Frontend

- `App.tsx` owns routing, the fixed header, auth gate, setup screen, error
  boundary, and lazy-loaded pages.
- `AuthProvider` loads `GET /auth/status` first, then the session.
- `api/client.ts` adds JSON headers and the CSRF token, and emits an
  unauthorized event on 401.
- TanStack Query hooks live per domain in `frontend/src/api`.
- Recharts renders allocation, net-worth trend, and XIRR trend charts with
  animations disabled for deterministic rendering.
- The UI is responsive; mobile uses a bottom navigation bar.

## Deployment

- `Dockerfile` builds the frontend, runs the backend checks, and copies the SPA
  into the FastAPI image as `app/static`.
- `SPAStaticFiles` returns `index.html` for client-side routes while preserving
  404s for missing assets.
- `docker-compose.yml` exposes port `8000`, bind-mounts `backend/data`, and
  defines a healthcheck on `/health`.
- SQLite absolute URLs use four slashes: `sqlite:////app/data/app.db`.

## Design notes and limits

WealthLedger deliberately optimizes for a private, single-household deployment:

- **Single process.** Sessions and rate limits are in memory; use one worker.
- **SQLite.** Excellent for one user and one container; not a multi-writer
  cluster.
- **Floats for money.** Values are rounded at the edges; a financial-grade
  deployment would use integer paise or decimals.
- **Hand-written additive migrations.** They preserve existing data and run at
  startup; a larger project would use Alembic.
- **JSON `details` fields.** Flexible for invoice and account metadata, but
  type-specific schemas are enforced in services, not by the database.
- **Market data is best-effort.** Providers can rate-limit or change; cached
  values and manual invoice rates keep the app usable.

These are reasonable tradeoffs for a self-hosted personal tracker. If you plan
to run it for many users, revisit the storage, session, and migration layers
first.
