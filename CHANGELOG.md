# Changelog

All notable changes to WealthLedger are documented here.

## v1.0.0 — 2026-12-01

The first stable release of WealthLedger: a private, self-hosted Indian
portfolio tracker in one Docker container.

### Added

- Single DB-backed login with first-run account creation from the UI.
- Secure password storage with salted `scrypt` hashes.
- Owner labels stored in SQLite and managed from a new Settings page.
- Cash-first ledger with automatic purchase debits and sale credits.
- Stocks, mutual funds, liquid/arbitrage funds, bank balances, fixed deposits,
  PF, PPF, NPS, physical gold, gold jewellery, diamond jewellery, real estate,
  and cash.
- XIRR and CAGR/absolute returns for portfolio, equity, and gold scopes.
- Allocation, net-worth trend, and daily XIRR history charts.
- Gold invoice modelling: purity, wastage, making/setting charges, diamonds,
  discount, GST, and total-paid override.
- FD maturity projections and interest credits.
- Retirement accounts grouped by owner, with PF passbook components and NPS
  units/NAV.
- Market-data sync for Yahoo Finance, MFAPI.in, and Joyalukkas gold rates.
- Responsive React UI with mobile navigation.
- Screenshot-driven README and documentation set.
- Docker Compose self-hosting with a persistent SQLite database.
- Backup, restore, password-recovery, HTTPS, and troubleshooting guides.

### Changed

- Authentication no longer depends on `AUTH_USERNAME`, `AUTH_PASSWORD`, or
  `OWNERS` environment variables.
- Existing owner labels are migrated from `asset.owner` values.
- The Assets wizard now exposes liquid funds, arbitrage funds, and bank
  balances.
- Docker Compose uses a portable default network instead of an external
  machine-specific network.

### Security

- HttpOnly sessions, CSRF protection, login throttling, and security headers.
- First-run setup is public only until the first account exists.
- No telemetry; market-data requests send only symbols/scheme codes.

### Licensing

- Released as source-available under the PolyForm Noncommercial License 1.0.0.
- Commercial use requires a separate paid license.
- Contributions are accepted under the Contributor License Agreement so the
  project can remain dual-licensed.

### Known limitations

- Single-user, single-container design; sessions and rate limits are in memory.
- SQLite is the only supported database.
- INR-only reporting.
- Market data is best-effort and depends on public providers.
