# Using WealthLedger

This guide walks through the product from first launch to everyday use.

## First launch

Open the app at `http://localhost:8000`.

The first screen asks you to create:

1. **Username** — the single login for this portfolio.
2. **Password** — at least 8 characters. A longer, unique password is strongly recommended.
3. **Owner name** — a display label for the first person in the household.

The setup screen disappears permanently once the account exists. If you host the
app on a network, complete this step before exposing it to anyone else.

> There is no separate "admin" account and no credentials in `.env`. The login
> lives in the SQLite database.

![Create your account](images/setup.jpeg)

## Navigation

| Section | What it is for |
| --- | --- |
| **Dashboard** | Net worth, portfolio value, cash, retirement, returns, allocation, trends |
| **Assets** | Stocks, mutual funds, gold, and real estate |
| **Cash** | Money available for purchases; deposits and withdrawals |
| **FD** | Fixed deposits with their own principal, tenure, and interest |
| **Retirement** | PF, PPF, and NPS accounts grouped by owner |
| **Transactions** | Every entry, newest first |
| **Settings** (gear) | Owner labels |

## Dashboard

![Dashboard](images/dashboard.jpeg)

### The four headline numbers

| Tile | Meaning |
| --- | --- |
| **Net worth** | Every asset plus cash, including retirement, gold, and real estate |
| **Total portfolio** | Stocks, mutual funds, fixed deposits, liquid funds, and arbitrage funds |
| **Cash** | The managed cash ledger balance |
| **Retirement** | PF + PPF + NPS balances across all owners |

### Return tiles

WealthLedger shows three scopes:

- **Portfolio** — stocks, mutual funds, and physical gold.
- **Equity** — stocks and non-gold mutual funds.
- **Gold** — physical gold plus gold ETFs/funds.

Each scope has two metrics:

- **XIRR** — money-weighted annualized return. It accounts for the size and
  timing of every cash flow, so a large purchase near the end does not get the
  same weight as an early one.
- **CAGR or absolute return** — CAGR annualizes current value against net
  invested capital once the scope has more than one year of history. Newer
  holdings show absolute return instead, because annualizing a few weeks or
  months exaggerates the number.

Retirement accounts are excluded from Total Portfolio and XIRR. They count in
net worth only.

### Charts

- **Allocation** — by category, asset type, and individual asset.
- **Net Worth Trend** — the cumulative net-worth effect of every entry.
- **XIRR Trend** — one point per recorded day. Historical points are backfilled
  from the entry history and available price data.

## Cash

Cash is a managed ledger, not a normal asset.

- **Add Cash** records money entering the portfolio.
- **Withdraw** records money leaving it.
- Buying an asset debits cash.
- Selling an asset credits the sale proceeds back to cash.
- Backdated gold purchases are treated as history and do not move cash.
- The app rejects a purchase or withdrawal that would make cash negative.

Start here before adding investments. If cash is zero, a purchase will be
rejected with a message asking you to add money first.

![Cash](images/cash.jpeg)

## Assets

![Assets](images/assets.jpeg)

### Add an asset

The Assets wizard has four steps: **Type → Details → Holding → Review**.

1. Choose the asset type.
2. Enter the name, owner, and symbol/scheme code where relevant.
3. Enter the opening value, units, and date.
4. Review and save.

The opening holding is a normal dated entry. For a backdated purchase, it still
uses cash unless the asset is gold. If cash is insufficient, add cash first.

The Assets wizard covers:

- Stocks
- Mutual funds
- Liquid funds
- Arbitrage funds
- Bank balances
- Physical gold (coin/bar)
- Gold jewellery
- Diamond jewellery
- Real estate

Fixed deposits have their own page. Retirement accounts are created
automatically per owner. Cash is managed from the Cash page.

### Asset detail

![Asset detail](images/asset-detail.jpeg)

The detail page shows:

- Current value and overall gain
- Invested value and total units
- Latest price or NAV and its source/time
- Asset details and owner
- Full transaction history

Use **Buy** and **Sell** to add entries. Use **Edit Asset** to change the name,
type, symbol, owner, or details. Editing an asset does not rewrite its history.

### Buy and sell rules

| Action | Effect |
| --- | --- |
| **Buy** | Adds units and cost. Debits cash when the entry moves cash. |
| **Sell** | Removes units at moving-average cost basis. Credits proceeds to cash. |
| **Deposit** | Adds cash. |
| **Withdrawal** | Removes cash. |
| **Interest** | Grows an FD, PF, or PPF balance without adding invested capital. |

The app prevents selling more units than were held on that date. When a
backdated entry changes, the cost basis of later sales is recalculated.

### Delete an asset

Deleting an asset also deletes its entries. The app validates that cash would
not go negative after the deletion. For financial records, prefer keeping a
closed asset and recording a sell instead.

## Fixed deposits

![Fixed deposits](images/fd.jpeg)

Each FD stores:

- Principal
- Start date
- Tenure in months
- Annual interest rate
- Interest credits and withdrawals

Principal is paid from cash. **Add Interest** grows the FD balance. **Withdraw**
reduces it and credits cash. The page shows the maturity date and a projected
maturity value using annual compounding.

FDs count in **Total Portfolio**, net worth, and portfolio returns.

## Retirement

![Retirement](images/retirement.jpeg)

Every owner gets a PF, PPF, and NPS account. Open an account to manage its
entries.

### PF

Record contributions with the employee, employer, and pension amounts from
your EPFO passbook. PF entries do not move the app's cash balance. Interest
credits are supported.

### PPF

PPF is a 15-year balance account:

- **Add Money** debits cash.
- **Add Interest** grows the balance.
- **Withdraw** credits cash.
- The maturity date is 15 years after the first contribution.

### NPS

NPS is market-linked:

- Contributions store units and NAV.
- Current value = units × latest NAV.
- Cash linkage is optional.
- Interest entries are not allowed.

All three count in **net worth**, not in Total Portfolio or XIRR.

## Gold and jewellery

Gold assets store purity and an invoice breakdown:

- **Purity**: 14K, 18K, 22K, or 24K.
- **Gold rate** or **direct gold value**.
- **Wastage** as percentage, grams, or flat amount.
- **Making charge** flat or per gram.
- **Diamond/stone lines** by carat rate or direct value.
- **Setting charge**.
- **Discount** (applied before GST; reduces diamond/stone value first).
- **GST** as percentage or amount.
- **Total paid overrides** to match the printed bill.

The portfolio counts gold value plus net diamond value. Wastage, making charge,
setting charge, and GST are buying costs paid from cash. Diamonds are held at
invoice cost because there is no live diamond rate.

Live 22K and 24K board rates are fetched from Joyalukkas and cached for 12
hours. 18K and 14K are derived from the 24K rate. The header **Sync** button and
the daily scheduler refresh rates. If the provider is unavailable, the last
cached rate is kept, and you can always enter the invoice rate manually.

## Owners

![Settings](images/settings.jpeg)

Owners are display and grouping labels, not logins. The household shares one
login; owners let you separate assets and retirement accounts.

- The first owner is the default for new assets.
- Add, rename, or delete owners in **Settings**.
- Renaming an owner updates every asset that uses it.
- An owner that still has assets cannot be deleted.
- If you need a fresh default, rename the first owner or move assets to another
  owner before deleting.

## Sync

The header **Sync** button refreshes:

- Stock prices from Yahoo Finance
- Mutual-fund NAVs from MFAPI.in
- 22K/24K gold rates from Joyalukkas

A daily job also runs at **09:00**. Prices are cached so page views do not
depend on an external service. If a provider is down, the last successful value
is shown.

## Transactions

![Transactions](images/transactions.jpeg)

The Transactions page lists every entry, newest first. Use the search box to
filter by asset, type, owner, or notes. Entries link back to their asset so you
can edit the source record.

## Settings

The gear icon opens **Settings**, currently focused on owners. This is the
place to:

- Add a new owner label.
- Rename an owner (updates every asset).
- Delete an unused owner.

## Common tasks

### Record a stock purchase

1. Add cash if needed.
2. Open **Assets → Add Asset → Stock**.
3. Enter the name, symbol, opening value, units, and date.
4. Save.
5. Use **Buy** later for additional purchases.

### Record a sale

1. Open the asset.
2. Click **Sell**.
3. Enter units, sale value, and date.
4. The app credits the proceeds to cash and recalculates later cost bases.

### Record an FD

1. Open **FD → Add FD**.
2. Enter principal, start date, tenure, and rate.
3. Save.
4. Use **Add Interest** for each credit.

### Record a PPF contribution

1. Open **Retirement → owner → PPF**.
2. Click **Add Money**.
3. Enter the amount and date.
4. Cash is debited automatically.

### Change the default owner

The first owner in Settings is the default. Move assets to another owner before
deleting the first one.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| "Cash balance would go negative" | Add cash first, or check the purchase/withdrawal amount. |
| A stock or fund has no latest price | Run **Sync**; the provider may be temporarily unavailable. |
| Gold value looks stale | The 12-hour cache keeps the last rate; run **Sync** or enter the invoice rate. |
| Return shows absolute instead of CAGR | The scope has less than one year of history. |
| Total portfolio is smaller than net worth | Total portfolio excludes cash, gold, real estate, and retirement by design. |
| Owner cannot be deleted | Assets still use that owner. Rename the owner or move the assets first. |
| Setup screen does not appear | An account already exists. Sign in instead. |
| Forgot the password | See [FAQ](FAQ.md#how-do-i-reset-a-forgotten-password). |
