<div align="center">

# WealthLedger

### Your whole net worth. One private dashboard.

**A self-hosted Indian portfolio tracker** for stocks, mutual funds, fixed deposits, gold, real estate, cash, PF, PPF and NPS — with XIRR, CAGR, allocation, and net-worth history.

FastAPI · React · TypeScript · SQLite · Docker

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Release](https://img.shields.io/badge/release-v1.0.0-6366f1)](CHANGELOG.md)
[![License: PolyForm Noncommercial](https://img.shields.io/badge/license-PolyForm%20Noncommercial-blue)](LICENSE)
[![Commercial license](https://img.shields.io/badge/commercial%20license-available-7c3aed)](COMMERCIAL-LICENSING.md)

**[Features](#features)** · **[Screenshots](#screenshots)** · **[Quick start](#quick-start)** · **[Documentation](#documentation)** · **[Architecture](#architecture)** · **[License](#license)**

</div>

<p align="center">
  <img src="docs/images/dashboard.jpeg" alt="WealthLedger dashboard showing net worth, returns, allocation and XIRR trend" width="100%" />
</p>

> Your financial life is private. WealthLedger keeps it that way — one container, one SQLite file, no third-party account.

## Why WealthLedger?

Most portfolio trackers ask you to hand your holdings to a cloud service. Spreadsheets are private but brittle. WealthLedger is the middle ground: a real product you own and run yourself.

| | Spreadsheet | Cloud tracker | **WealthLedger** |
| --- | --- | --- | --- |
| Your data stays on your machine | ✅ | ❌ | ✅ |
| Indian asset classes (FD, PPF, NPS, gold, property) | DIY | partial | ✅ |
| Cash-first ledger | manual | ❌ | ✅ |
| XIRR + CAGR + scoped returns | DIY | partial | ✅ |
| Gold invoice modelling | ❌ | ❌ | ✅ |
| One-command self-hosting | ❌ | ❌ | ✅ |
| No cloud account, no subscription, no telemetry | ✅ | ❌ | ✅ |

Screenshots in this README use a **fictional demo portfolio**. No real financial data is included.

## Features

### Everything in one net-worth view

- **Net worth, total portfolio, cash, and retirement** in one dashboard.
- **Portfolio, equity, and gold scopes** for returns.
- **XIRR** (money-weighted) and **CAGR** for holdings older than one year; absolute return for newer holdings.
- **Allocation** by category, asset type, and individual asset.
- **Net-worth trend** and **daily XIRR history** charts.

### Indian asset classes, properly modelled

- Stocks and mutual funds, including liquid and arbitrage funds.
- Fixed deposits with principal, tenure, interest rate, maturity value, and interest credits.
- PF, PPF, and NPS accounts, grouped by owner.
- Physical gold, gold jewellery, and diamond jewellery with invoice-level detail.
- Real estate, bank balances, and managed cash.
- NPS is valued like a mutual fund: units × latest NAV.

### Cash-first ledger

- Add cash first, then buy assets from it.
- Purchases debit cash; sales credit proceeds back automatically.
- Backdated gold purchases are treated as history and do not move today's cash.
- Negative cash balances are rejected, so the ledger cannot quietly go wrong.
- Moving-average cost basis is recalculated after every buy or sell.

### Gold the way jewellers bill it

- 14K, 18K, 22K, and 24K purity.
- Gold rate or direct gold value.
- Wastage as percentage, grams, or flat amount.
- Making charge flat or per gram.
- Multiple diamond/stone lines by carat rate or direct value.
- Setting charge, discount, GST as percentage or amount, and a total-paid override.
- Live 22K/24K board rates, cached for 12 hours, with manual invoice rates still supported.

### Owners without separate logins

- One secure login for the household.
- Owner labels group assets and retirement accounts.
- Add, rename, or remove owners from **Settings**.
- Renaming an owner updates every asset that uses it.

### Private by design

- Single Docker container, no external database service.
- SQLite database at `backend/data/app.db`.
- First-run account creation from the UI; credentials are not stored in `.env`.
- Passwords hashed with `scrypt`.
- No analytics, no tracking, no telemetry.

## How the numbers fit together

| Metric | What it includes |
| --- | --- |
| **Net worth** | Every asset plus cash, including retirement balances, gold, and real estate |
| **Total portfolio** | Stocks, mutual funds, fixed deposits, liquid funds, and arbitrage funds |
| **Retirement** | PF, PPF, and NPS balances; included in net worth, excluded from total portfolio and XIRR |
| **Portfolio XIRR** | Stocks, mutual funds, and gold; retirement accounts are excluded |
| **CAGR / absolute return** | Portfolio, equity, and gold scopes; annualized only after one year |

This separation is deliberate: a house, emergency cash, and a PPF balance should count in net worth, but they should not distort the return on your market portfolio.

## Screenshots

### First launch and sign in

| Create your account | Sign in |
| --- | --- |
| ![Create account](docs/images/setup.jpeg) | ![Sign in](docs/images/login.jpeg) |

### Dashboard and holdings

| Dashboard | Assets |
| --- | --- |
| ![Dashboard](docs/images/dashboard.jpeg) | ![Assets](docs/images/assets.jpeg) |

| Asset detail | Cash ledger |
| --- | --- |
| ![Asset detail](docs/images/asset-detail.jpeg) | ![Cash](docs/images/cash.jpeg) |

### Fixed deposits, retirement, and activity

| Fixed deposits | Retirement |
| --- | --- |
| ![Fixed deposits](docs/images/fd.jpeg) | ![Retirement](docs/images/retirement.jpeg) |

| Transactions | Settings and owners |
| --- | --- |
| ![Transactions](docs/images/transactions.jpeg) | ![Settings](docs/images/settings.jpeg) |

## Supported assets

| Asset class | What WealthLedger tracks |
| --- | --- |
| **Stocks** | Units, buy/sell history, moving-average cost, latest price |
| **Mutual funds** | Units, NAV, buy/sell history, cost basis |
| **Liquid / arbitrage funds** | Same mutual-fund model, debt allocation |
| **Fixed deposits** | Principal, start date, tenure, rate, interest credits, maturity value |
| **PF** | Employee, employer, pension and interest components |
| **PPF** | Contributions, yearly interest, withdrawals, 15-year maturity |
| **NPS** | Units, NAV, contributions, redemptions, current value |
| **Physical gold** | Grams, purity, invoice breakdown, live board rate |
| **Gold jewellery** | Same as physical gold, with jewellery invoice costs |
| **Diamond jewellery** | Gold plus diamond/stone lines, setting charge, GST |
| **Real estate** | Purchase price, registration, broker charges, current value |
| **Bank balance** | Balance accounts included in net worth |
| **Cash** | Managed ledger for deposits, withdrawals, buys, and sales |

## Quick start

You need [Docker](https://www.docker.com/get-started/) with Compose (Docker Desktop on Windows and macOS).

```bash
git clone <your-fork-url> wealthledger
cd wealthledger

docker compose up --build -d
```

Open **http://localhost:8000**.

On first launch the app asks you to create:

1. a username and password,
2. the first owner label (for example, your name).

The setup screen is available only until the first account exists. After that it is permanently disabled. No credentials live in `.env`.

To stop the app:

```bash
docker compose down
```

Your data stays in `backend/data/app.db` between restarts and rebuilds.

### Updating

```bash
git pull
docker compose up --build -d
```

### Optional configuration

Copy `.env.example` to `.env` only if you want to change session behaviour:

```env
AUTH_SESSION_TTL_MINUTES=720
AUTH_SESSION_IDLE_MINUTES=60
AUTH_MAX_LOGIN_ATTEMPTS=5
AUTH_LOGIN_WINDOW_SECONDS=300
# AUTH_COOKIE_SECURE=true
```

There are no `AUTH_USERNAME`, `AUTH_PASSWORD`, or `OWNERS` variables anymore.

## Everyday workflow

1. **Add cash** on the Cash page.
2. **Add assets** from Assets, Fixed Deposits, or Retirement.
3. **Record buys and sells** from the asset detail page.
4. **Sync** prices, NAVs, and gold rates from the header, or let the daily 09:00 job do it.
5. **Review** the dashboard, allocation, returns, and transaction history.
6. **Manage owners** from the Settings gear in the header.

Full walkthrough: **[Using WealthLedger](docs/USAGE.md)**.

## Documentation

| Document | What it covers |
| --- | --- |
| **[Documentation index](docs/README.md)** | Reading paths and document map |
| **[Using WealthLedger](docs/USAGE.md)** | Every screen, asset type, cash rule, and return metric |
| **[Self-hosting](docs/SELF-HOSTING.md)** | Docker, configuration, backups, restore, HTTPS, upgrades |
| **[Architecture](docs/ARCHITECTURE.md)** | Components, data model, ledger, XIRR, market data, auth |
| **[Development](docs/DEVELOPMENT.md)** | Local setup, tests, build, project layout, conventions |
| **[FAQ](docs/FAQ.md)** | Common questions and safe recovery steps |
| **[Changelog](CHANGELOG.md)** | Release history and v1.0.0 notes |

## Architecture

```mermaid
flowchart LR
    Browser["React SPA\nVite + TypeScript"] --> API["FastAPI\n/api/v1"]
    API --> DB[("SQLite\nbackend/data/app.db")]
    API --> Market["Yahoo Finance\nMFAPI.in\nJoyalukkas gold rates"]
    Scheduler["APScheduler\n09:00 daily"] --> Market
    Scheduler --> DB
    API --> Static["SPA static files\nserved by FastAPI"]
```

- **One container** builds the React app and serves it from FastAPI on port `8000`.
- **SQLite** is the source of truth. Portfolio snapshots and XIRR history are derived from entries.
- **The market-data layer** fetches stock prices, mutual-fund NAVs, and gold board rates; cached values keep the app usable when a provider is unavailable.
- **The scheduler** refreshes market data once a day and records an XIRR point.
- **Sessions** are held in process memory; this is a single-user, single-container app.

Deeper design notes: **[Architecture](docs/ARCHITECTURE.md)**.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/app.db` | SQLite connection; Compose sets `sqlite:////app/data/app.db` |
| `ENVIRONMENT` | `development` | `production` disables API docs and enables secure defaults |
| `AUTH_SESSION_TTL_MINUTES` | `720` | Absolute session lifetime |
| `AUTH_SESSION_IDLE_MINUTES` | `60` | Idle timeout |
| `AUTH_MAX_LOGIN_ATTEMPTS` | `5` | Failed attempts allowed per IP |
| `AUTH_LOGIN_WINDOW_SECONDS` | `300` | Rate-limit window |
| `AUTH_COOKIE_SECURE` | `true` in production | Set `false` only for plain HTTP on a trusted network |

## Data, backup, and restore

Your portfolio lives in one file:

```text
backend/data/app.db
```

To make a consistent backup, stop the app and copy the file:

```bash
docker compose down

# macOS / Linux
cp backend/data/app.db ~/wealthledger-backup.db

# Windows PowerShell
Copy-Item .\backend\data\app.db .\wealthledger-backup.db

docker compose up -d
```

You can also use SQLite's online backup API or `VACUUM INTO` while the app is running. Timestamped backups are the safest habit:

```text
backend/data/backups/app-YYYYMMDD-HHMMSS.db
```

There is also a JSON portfolio export for development:

```bash
cd backend
uv run python scripts/backup.py     # writes portfolio_backup.json
uv run python scripts/restore.py    # REPLACES portfolio data — back up first
```

`restore.py` replaces portfolio data. It does **not** replace the login account, and it rebuilds owner labels from the restored assets. Always stop the app and back up `app.db` before running it.

Full backup and restore guide: **[Self-hosting](docs/SELF-HOSTING.md#backups)**.

## Security and privacy

- **One DB-backed login**, created on first launch. Passwords are stored as salted `scrypt` hashes.
- **HttpOnly session cookies**, CSRF protection on mutations, login throttling, and security headers.
- **No telemetry.** Market-data requests send only stock symbols, scheme codes, or nothing at all for gold; portfolio amounts and entry history never leave your server.
- **First-run setup is open until the first account exists.** Complete setup before exposing the app.
- If you access the app from outside `localhost`, put it behind HTTPS (Caddy, nginx, or a reverse proxy). Do not expose port `8000` directly to the internet.
- Back up `backend/data/app.db` regularly and keep `.env` private.

Security details and hardening checklist: **[Self-hosting](docs/SELF-HOSTING.md#security)**.

## Development

The Docker build runs linting, formatting, tests, and the production frontend build, so a failed check stops the image.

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
npm test
npm run build
```

Open **http://localhost:5173** for the Vite dev UI. Vite proxies `/api` to `http://localhost:8000`.

### Project structure

```text
backend/
  app/
    api/            FastAPI routers
    core/           config, asset/entry types, security, gold rules
    services/       cash ledger, valuation, XIRR, CAGR, FD, retirement, market data
    models.py       SQLModel tables
    schemas.py      API schemas
  tests/            pytest suite with isolated databases
  data/app.db       live SQLite database
frontend/
  src/
    api/            fetch client and React Query hooks
    components/     UI primitives, charts, forms
    pages/          Dashboard, Assets, Cash, FD, Retirement, Transactions, Settings
  public/           favicon and static assets
docs/               user, self-hosting, architecture and development guides
docs/images/        README screenshots
Dockerfile          one-container production build
docker-compose.yml  local self-hosting
```

More detail: **[Development](docs/DEVELOPMENT.md)**.

## Contributing

Issues and pull requests are welcome. Code, tests, docs, and design
contributions are accepted under the [Contributor License Agreement](CLA.md), so
the project can stay dual-licensed. You keep ownership of your work.

If you find a security issue, please report it privately through GitHub's
security advisory feature instead of opening a public issue.

Good first contributions:

- Add tests for a calculation or edge case.
- Improve mobile polish or accessibility.
- Add an import format for broker/NSDL/CDSL statements.
- Improve documentation or screenshots.

Read **[Contributing](CONTRIBUTING.md)** for setup, checks, and the PR checklist.

## License

WealthLedger is **source-available and dual-licensed**:

- **[PolyForm Noncommercial License 1.0.0](LICENSE)** — free for personal,
  hobby, study, research, experimentation, and noncommercial organizations
  (charity, education, public research, public safety/health, environmental, and
  government use).
- **[Commercial license](COMMERCIAL-LICENSING.md)** — required for for-profit
  companies, internal business use, client work, SaaS, resale, embedding in a
  commercial product, or any commercial activity.

This is **not an OSI-approved open-source license**. The source is public so
people can learn from it, self-host it personally, and contribute. Commercial
use is a paid license.

Contributions are accepted under the [CLA](CLA.md), which lets the maintainer
distribute contributed code under both the noncommercial and commercial
licenses.

## Support the project

WealthLedger is free for personal and noncommercial use. If it has been useful
to you and you would like to support further app development, testing, and
maintenance, UPI contributions are welcome:

**UPI ID:** `vimaleshbe-4@okicici`

Financial support is optional and does not grant a commercial license. Code
contributions, bug reports, documentation improvements, and sharing the project
are equally appreciated.

## Disclaimer

WealthLedger is a personal portfolio tracking tool, not financial advice. Always verify your own numbers before making investment decisions.

---

<p align="center">
  <sub>Built for people who would rather own their data than rent a dashboard.</sub>
</p>
