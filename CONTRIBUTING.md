# Contributing to WealthLedger

Thanks for taking the time to improve WealthLedger. Contributions of code,
tests, documentation, design, and bug reports are welcome.

WealthLedger is **source-available and dual-licensed**: free for personal and
noncommercial use, with paid commercial licenses. To keep that model possible,
code contributions are accepted under the [Contributor License Agreement](CLA.md).
You keep ownership of your work and grant the maintainer the rights needed to
distribute it under both the noncommercial and commercial licenses.

## Ways to contribute

- **Report a bug** with steps to reproduce and the expected behavior.
- **Request a feature** with the problem it solves.
- **Improve docs** — setup guides, screenshots, troubleshooting.
- **Add tests** for calculations, validation, and edge cases.
- **Improve the UI** — accessibility, mobile polish, empty states.
- **Add an import format** for broker/NSDL/CDSL statements.
- **Fix a labelled issue** or a “good first issue”.

For security issues, do **not** open a public issue. Use GitHub's private
security advisory feature instead.

## Development setup

See [Development](docs/DEVELOPMENT.md) for prerequisites, commands, and the
project layout.

Quick version:

```bash
# Backend
cd backend
uv sync
uv run pytest
uv run ruff check . && uv run ruff format --check .

# Frontend
cd frontend
npm install
npm test
npm run build
```

## Pull request checklist

- [ ] The change has a clear, focused purpose.
- [ ] Backend tests pass: `cd backend && uv run pytest`.
- [ ] Ruff check and format pass: `uv run ruff check . && uv run ruff format --check .`.
- [ ] Frontend tests pass: `cd frontend && npm test`.
- [ ] The production build passes: `npm run build`.
- [ ] New calculations, validation, or edge cases have tests.
- [ ] Docs or screenshots are updated when behavior changes.
- [ ] No real portfolio data, credentials, or database files are included.
- [ ] Screenshots use fictional demo data.
- [ ] The PR includes: “I have read the CLA and agree to its terms for this contribution.”

## Commit style

Short, imperative subjects are easiest to review:

```text
fix: reject a sale above units held on that date
feat: add owner management settings page
docs: add self-hosting backup guide
test: cover PPF maturity on leap-day openings
```

## Data safety

Never commit or attach:

- `backend/data/app.db` or any real SQLite database;
- `backend/portfolio_backup.json` or exported portfolio data;
- `.env` files or credentials;
- screenshots of a real portfolio.

Use a throwaway database for experiments:

```bash
cp backend/data/app.db backend/data/test.db
cd backend
DATABASE_URL=sqlite:///./data/test.db uv run uvicorn app.main:app --reload
```

The pytest suite uses an isolated temporary database and refuses to clean a
database outside its temp directory.

## Review and licensing

- The maintainer reviews pull requests for correctness, tests, and fit.
- Contributions are accepted under the [CLA](CLA.md).
- The project remains dual-licensed; commercial licenses are handled separately
  in [Commercial licensing](COMMERCIAL-LICENSING.md).
- A contribution does not grant you a commercial license to the project.

## Financial support

If you would rather support development financially, UPI is optional:

**UPI ID:** `vimaleshbe-4@okicici`

Donations go toward development, testing, and maintenance. They do not grant a
commercial license; commercial use still requires a written agreement.

Thank you for helping make WealthLedger better.
