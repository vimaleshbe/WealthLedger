<div align="center">

# WealthLedger

### Your whole net worth. One private dashboard.

A calm, private place to see your stocks, mutual funds, fixed deposits, gold,
property, cash, PF, PPF, and NPS — all in one view.

**[Watch the demo](#watch-the-demo)** · **[See it](#screenshots)** · **[Get started](#get-started)** · **[Everyday use](#everyday-use)** · **[License](#license)**

</div>

<p align="center">
  <img src="docs/images/hero.jpeg" alt="WealthLedger — your whole net worth, one private dashboard" width="100%" />
</p>

> Your money is personal. WealthLedger keeps it that way.

## Watch the demo

[![Silent preview of WealthLedger](docs/images/demo-preview.gif)](https://raw.githubusercontent.com/vimaleshbe/WealthLedger/main/docs/demo/wealthledger-demo.mp4)

The GIF is a **silent preview**. Click it for the full **2:28 narrated
walkthrough** with sound, or
[open the MP4 directly](https://raw.githubusercontent.com/vimaleshbe/WealthLedger/main/docs/demo/wealthledger-demo.mp4).
GitHub does not autoplay repository MP4s inside a README, so the full video
opens in your browser's video player (or downloads). Prefer stills? The
screenshots below cover the same tour.

## A calmer way to see your money

Most portfolio apps ask you to upload your financial life to someone else's
cloud. Spreadsheets keep it private, but they become fragile and hard to read.

WealthLedger is the middle ground: a real, polished app that runs on your own
machine. You open it in your browser, sign in, and see everything in one place.
No subscription. No ads. No one else looking at your numbers.

It is built for Indian families: fixed deposits, PPF, NPS, gold jewellery,
property, and cash all sit next to your stocks and mutual funds.

## What you can do

- See your **total net worth** without opening five different apps.
- Track **stocks, mutual funds, liquid funds, arbitrage funds, and FDs**.
- Record **gold, jewellery, diamonds, property, and bank balances**.
- Manage **PF, PPF, and NPS** for each person in the household.
- Start with **cash**, then buy assets from it — just like real life.
- Understand returns with **XIRR**, **CAGR**, and simple absolute returns.
- See **allocation** and **net-worth history** at a glance.
- Keep a **full transaction history** you can search.
- Share one login with your family and use **owner labels** to separate assets.

Screenshots below use a **demo portfolio**. Your real data is never used in the
docs.

## Screenshots

### Your dashboard

![Dashboard](docs/images/dashboard.jpeg)

### Everything you own

| Assets | Asset details |
| --- | --- |
| ![Assets](docs/images/assets.jpeg) | ![Asset details](docs/images/asset-detail.jpeg) |

### Cash, FDs, and retirement

| Cash | Fixed deposits |
| --- | --- |
| ![Cash](docs/images/cash.jpeg) | ![Fixed deposits](docs/images/fd.jpeg) |

| Retirement | Transactions |
| --- | --- |
| ![Retirement](docs/images/retirement.jpeg) | ![Transactions](docs/images/transactions.jpeg) |

### Owners and first launch

| Create your account | Sign in |
| --- | --- |
| ![Create account](docs/images/setup.jpeg) | ![Sign in](docs/images/login.jpeg) |

| Settings and owners |
| --- |
| ![Settings](docs/images/settings.jpeg) |

## Why WealthLedger?

| | Spreadsheet | Cloud app | **WealthLedger** |
| --- | --- | --- | --- |
| Your data stays with you | ✅ | ❌ | ✅ |
| Indian assets like FD, PPF, NPS, gold, property | DIY | partial | ✅ |
| Cash-first buying and selling | manual | ❌ | ✅ |
| Clear returns and charts | DIY | partial | ✅ |
| One login for the household | ✅ | varies | ✅ |
| No subscription or ads | ✅ | ❌ | ✅ |

## Get started

You only need [Docker Desktop](https://www.docker.com/get-started/). Then, in a
terminal:

```bash
git clone https://github.com/vimaleshbe/WealthLedger.git
cd WealthLedger
docker compose up --build -d
```

Open **http://localhost:8000**.

The first screen asks you to create your account and the first owner label.
That is your household's login. After that, the setup screen disappears.

That's it. Your portfolio is ready.

> Prefer a detailed walkthrough? See **[Self-hosting](docs/SELF-HOSTING.md)**.

## Your first 10 minutes

1. **Add cash.** Open **Cash → Add Cash** and enter the money you have available
   for investing.
2. **Add your first asset.** Go to **Assets → Add Asset** and choose what you
   own — a stock, mutual fund, gold, or property.
3. **Add a fixed deposit** from the **FD** tab.
4. **Check your retirement accounts.** Open **Retirement**; PF, PPF, and NPS
   accounts are ready for each owner.
5. **Refresh prices.** Click **Sync** in the header.
6. **Look around.** The dashboard shows your net worth, returns, allocation,
   and trends.

## Everyday use

### Dashboard

Your home screen shows the numbers that matter: net worth, total portfolio,
cash, retirement, XIRR, and CAGR. Below them are allocation and trend charts,
plus the daily movement of your portfolio return.

### Assets

Add what you own and keep a dated history of every buy and sell. Open any asset
to see its current value, invested amount, latest price, and full history.

### Cash

Cash is the heart of the app. Buying an asset uses cash; selling an asset puts
money back. If a purchase would make cash negative, WealthLedger stops you and
asks you to add money first.

### Fixed deposits

Give each FD its principal, start date, tenure, and interest rate. Add interest
as it is credited. WealthLedger shows the maturity date and projected value.

### Retirement

PF, PPF, and NPS each have their own account for each owner.

- **PF** records employee, employer, and pension amounts.
- **PPF** takes money from cash, adds interest, and matures after 15 years.
- **NPS** is valued like a mutual fund, using units and NAV.

These count in your net worth, but not in your market-portfolio return.

### Gold and jewellery

Record gold coins, jewellery, or diamond jewellery with the details from the
jeweller's bill: purity, rate, wastage, making charge, diamonds, discount, GST,
and the total paid. WealthLedger keeps the buying costs separate from the gold
value, so your portfolio stays meaningful.

### Owners

Use **Settings** to add, rename, or remove the people whose assets you are
tracking. Owner is a label for grouping, not a separate login. Renaming an owner
updates every asset that uses it.

### Sync

The **Sync** button refreshes stock prices, mutual-fund NAVs, and gold rates. A
daily refresh also runs on its own. If a provider is unavailable, the last known
value is kept.

### Transactions

Every buy, sell, deposit, withdrawal, and interest credit is listed in one
place, newest first. Search by asset, type, owner, or notes.

## Your data stays yours

WealthLedger runs on your machine. Your portfolio is stored in one file on your
computer, not in someone else's cloud.

- No account with a third-party service.
- No ads, analytics, or tracking.
- Market-data lookups send only stock symbols, fund codes, or nothing at all
  for gold. Your amounts and history stay local.
- One login, with a strong password, created by you on first launch.

If you access it from outside your home, put it behind HTTPS. The
**[self-hosting guide](docs/SELF-HOSTING.md)** explains how.

## Backups are simple

Your portfolio lives in one file:

```text
backend/data/app.db
```

To back it up, stop the app and copy that file somewhere safe. To restore, copy
it back. The **[backup guide](docs/SELF-HOSTING.md#backups)** has the exact
steps for macOS, Linux, and Windows.

## Need help?

| I want to… | Read |
| --- | --- |
| Learn every screen and asset type | **[Using WealthLedger](docs/USAGE.md)** |
| Set up, back up, or move the app | **[Self-hosting](docs/SELF-HOSTING.md)** |
| Fix a problem or understand a number | **[FAQ](docs/FAQ.md)** |
| See how it is built or contribute | **[Architecture](docs/ARCHITECTURE.md)** · **[Development](docs/DEVELOPMENT.md)** · **[Contributing](CONTRIBUTING.md)** |

## License

WealthLedger is **free for personal and family use**.

- **Personal, hobby, study, research, and noncommercial use** is free under the
  [PolyForm Noncommercial License 1.0.0](LICENSE).
- **Companies and commercial use** need a paid license. See
  [Commercial licensing](COMMERCIAL-LICENSING.md).
- **Code and documentation contributions** are welcome under the
  [CLA](CLA.md).

This is source-available software, not OSI open source. The source is public so
people can learn from it, self-host it for themselves, and make it better.

## Support the project

WealthLedger is free for personal and noncommercial use. If it has been useful
to you and you would like to support further development, testing, and
maintenance, UPI contributions are welcome:

**UPI ID:** `vimaleshbe-4@okicici`

Financial support is optional and does not grant a commercial license. Sharing
the project, reporting bugs, and suggesting improvements are just as valuable.

## Disclaimer

WealthLedger is a personal portfolio tracking tool, not financial advice. Always
verify your own numbers before making investment decisions.

---

<p align="center">
  <sub>Built for people who would rather own their data than rent a dashboard.</sub>
</p>
