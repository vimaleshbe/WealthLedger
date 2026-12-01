# FAQ

## Privacy

### Is my portfolio sent anywhere?

No. Portfolio data stays in `backend/data/app.db` on your machine.

Market-data requests are the only outbound calls:

- Yahoo Finance receives stock symbols.
- MFAPI.in receives mutual-fund scheme codes.
- Joyalukkas returns public gold board rates.

Portfolio amounts, units, owners, and transaction history never leave your
server. There is no analytics, telemetry, or third-party account.

### Can multiple people use it?

Yes, through **owner labels**, but there is one login for the household. Owners
are display and grouping labels, not separate accounts. Each owner gets their
own PF/PPF/NPS accounts, and assets can be assigned to either owner.

If you need separate logins with separate data, that is a different model; see
[Architecture: design notes](ARCHITECTURE.md#design-notes-and-limits).

## Accounts

### How do I reset a forgotten password?

There is no in-app password reset yet. You can reset the login while keeping the
portfolio:

1. Stop the app.
2. Back up `backend/data/app.db`.
3. Delete the row from the `user` table.
4. Start the app. The first-run setup screen returns.
5. Create a new login.

Full commands are in [Self-hosting: password reset](SELF-HOSTING.md#password-reset).
Back up first; this is an operational recovery step, not a normal feature.

### Why doesn't setup ask for an owner on upgrade?

Owners are migrated from existing `asset.owner` values. If the portfolio already
has owners, setup only asks for the login. A brand-new install asks for the
first owner too.

### How do I change owners?

Open **Settings** (gear icon in the header). You can add, rename, and delete
owners. Renaming updates every asset that uses the name. An owner with assets
cannot be deleted.

## Numbers

### Why is Total Portfolio different from Net Worth?

- **Total Portfolio** is the market sleeve: stocks, mutual funds, fixed
  deposits, liquid funds, and arbitrage funds.
- **Net Worth** includes everything: the market sleeve, cash, gold, real estate,
  and retirement balances.

This keeps a house or emergency cash from distorting the return on your market
portfolio.

### Why is my return showing absolute instead of CAGR?

CAGR is annualized and only shown once a scope has more than one year of
history. Annualizing a few weeks or months exaggerates the number, so the app
shows absolute return until then.

### Why is XIRR different from CAGR?

- **CAGR** compares current value with net invested capital over time.
- **XIRR** is money-weighted: it accounts for the size and timing of every cash
  flow.

If you invested a large amount recently, XIRR and CAGR will differ.

### Why is a purchase rejected?

The app will not let cash go negative. Add money on the Cash page, or reduce the
purchase/withdrawal amount. The error message names the problem.

### Why is a price missing or stale?

Market data is best-effort. Check the header **Sync** status and your outbound
network. If a provider is unavailable, WealthLedger keeps the last cached value.
For gold, you can always enter the invoice rate manually.

## Data

### How do I back up?

Stop the app and copy `backend/data/app.db`, or use SQLite's online backup API.
Full steps: [Self-hosting: backups](SELF-HOSTING.md#backups).

### What happens if I delete an asset?

Its entries are deleted too. The app validates that cash would not go negative
after the deletion. For long-term records, prefer recording a sale and keeping
the asset visible as a closed holding.

### Why is my FD marked matured?

The maturity date is the start date plus the tenure. If that date is in the
past, the FD is shown as matured. The balance and interest history remain
available.

### Why is NPS not in Total Portfolio?

NPS is a retirement account. Retirement balances count in net worth but are
excluded from Total Portfolio and XIRR, like PF and PPF.

### Can I use a currency other than INR?

Not currently. WealthLedger is built around Indian rupees and Indian asset
classes (FD, PPF, NPS, gold board rates).

### Can I run it on a Raspberry Pi?

It should work on an arm64 host with Docker, but it is not officially tested.
SQLite and the single-container design are a good fit for a small home server.
Use a backup strategy before relying on any new host.

### Is there a mobile app?

The web UI is responsive and includes bottom navigation on small screens. There
is no separate native app.

### Can I import broker or NSDL/CDSL statements?

Not yet. Entries are added manually or through the API.

### Is there an API?

Yes: `/api/v1`. In production, `/docs`, `/redoc`, and `/openapi.json` are
disabled. The API requires the session cookie and CSRF token for mutations.

## Operations

### How do I upgrade?

Back up the database, then:

```bash
git pull
docker compose up --build -d
```

Migrations are additive and preserve existing rows.

### Can I run a test copy?

Yes. Run a second container on a different port with a separate data directory.
Do not point two running containers at the same SQLite file. See
[Self-hosting: running a sandbox](SELF-HOSTING.md#running-a-sandbox-instance).

### Is there a license?

Yes. WealthLedger is **source-available and dual-licensed**:

- **Personal and noncommercial use** is free under the
  [PolyForm Noncommercial License 1.0.0](../LICENSE).
- **Commercial use** by a for-profit company, client work, SaaS, or an embedded
  commercial product requires a paid license. See
  [Commercial licensing](../COMMERCIAL-LICENSING.md).

This is not an OSI-approved open-source license. Code contributions are accepted
under the [CLA](../CLA.md) so the project can remain dual-licensed.
