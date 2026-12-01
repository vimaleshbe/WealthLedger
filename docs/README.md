# WealthLedger documentation

WealthLedger is a self-hosted Indian portfolio tracker. These guides cover the
product, self-hosting, the internal design, and local development.

> The screenshots in this repository use a fictional demo portfolio. They do
> not contain real financial data.

## Reading paths

### I want to use the app

1. [Quick start](../README.md#quick-start)
2. [Using WealthLedger](USAGE.md)
3. [FAQ](FAQ.md)

### I want to host it for my household

1. [Self-hosting](SELF-HOSTING.md)
2. [Backups and restore](SELF-HOSTING.md#backups)
3. [Security checklist](SELF-HOSTING.md#security)
4. [FAQ](FAQ.md)

### I want to understand or change the code

1. [Architecture](ARCHITECTURE.md)
2. [Development](DEVELOPMENT.md)
3. [README: project structure](../README.md#project-structure)
4. [Backups and restore](SELF-HOSTING.md#backups)

## Documents

| Document | Contents |
| --- | --- |
| [Using WealthLedger](USAGE.md) | Setup, dashboard metrics, assets, cash, FD, retirement, gold, owners, sync, transactions |
| [Self-hosting](SELF-HOSTING.md) | Docker, configuration, data location, backups, restore, upgrades, HTTPS, security, troubleshooting |
| [Architecture](ARCHITECTURE.md) | Components, data model, ledger rules, valuation, XIRR, market data, auth, frontend |
| [Development](DEVELOPMENT.md) | Local setup, tests, build, project layout, conventions, adding asset types, data safety |
| [FAQ](FAQ.md) | Common questions, return definitions, safe recovery steps |
| [License](../LICENSE) | PolyForm Noncommercial 1.0.0 terms |
| [Commercial licensing](../COMMERCIAL-LICENSING.md) | Paid commercial-use terms and how to request a license |
| [Contributing](../CONTRIBUTING.md) | Contribution workflow, checks, and CLA |

## Product at a glance

- **One login** for the household, created on first launch.
- **Owners** are labels for grouping assets, not separate accounts.
- **Cash-first ledger**: buy from cash, sales return to cash.
- **Net worth** includes everything; **Total Portfolio** is the market sleeve.
- **XIRR** is money-weighted; **CAGR** is annualized and only shown after one year.
- **One container** serves the React UI and the FastAPI API; SQLite stores everything.
