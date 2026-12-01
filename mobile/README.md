# WealthLedger Mobile

**Status: local-only architecture chosen. No app code yet.**

The Android app is a standalone, offline-first WealthLedger. There is no
backend, no server URL, no login, and no API. Everything lives on the phone.

- **Stack:** React Native + Expo
- **UI:** NativeWind, matching the indigo/emerald web theme
- **Storage:** encrypted local database on the device
- **Unlock:** Android biometrics / device credential
- **First launch:** ask for the owner names
- **Distribution:** signed APK via GitHub Releases
- **Network:** none required; optional price refresh is a separate decision

## What changes compared with the web app

| Web app | Mobile app |
| --- | --- |
| FastAPI + SQLite on a server | No server; local storage only |
| Login + session cookie + CSRF | No login; owner setup + biometric unlock |
| Domain logic in Python services | Domain logic ported to TypeScript |
| SQLite tables | Encrypted local JSON store |
| Server-side market sync | Optional on-device refresh, or manual prices |
| Browser localStorage/query cache | MMKV persistence + React Query cache |

The phone is the source of truth. The app must work with airplane mode on.

## Local data model

The device stores one versioned JSON document (or a small set of collections)
inside encrypted MMKV:

```json
{
  "version": 1,
  "owners": [{ "id": 1, "name": "Aarav", "isDefault": true }],
  "assets": [],
  "entries": [],
  "settings": {
    "biometricLock": true,
    "currency": "INR"
  },
  "market": {}
}
```

### Storage details

- `react-native-mmkv` with encryption enabled.
- Encryption key generated once with `expo-crypto` and stored in
  `expo-secure-store`.
- If the key is missing, generate a new key. Existing data cannot be read
  without the key, so a backup/export is essential.
- Use `schemaVersion` and migrations.
- Store derived values (cash, valuation, XIRR) as computed results, not as
  source data. Recompute on read.
- Keep one JSON document for atomic writes and easy backup. The data volume for
  a personal portfolio is small.

### Import and export

- **Import** the web app's `portfolio_backup.json` so existing users can move
  their assets, entries, and owners to the phone.
- **Export** the local database as JSON for backup and device migration.
- Use `expo-document-picker` for import and `expo-sharing`/`expo-file-system`
  for export.
- Warn that exported JSON is unencrypted. Offer an encrypted export later.

## Domain logic to port

The mobile app needs the same calculations as the web app, written in
TypeScript:

- cash ledger and cash effects;
- asset units and moving-average cost basis;
- current value for stocks, funds, FD, gold, retirement, real estate, bank;
- XIRR (Newton–Raphson + bisection fallback);
- CAGR vs absolute return;
- FD interest and maturity;
- PF/PPF/NPS balances;
- gold invoice breakdown;
- dashboard summary, allocation, net-worth trend, XIRR history;
- validation: no negative cash, no overselling, no over-withdrawal.

Port these as pure functions under `src/domain/` with unit tests. Keep the web
formulas as the reference.

## Market data

The app is offline-first. Prices can be handled in one of two ways:

1. **Manual prices (fully offline):** the user updates the latest price/NAV for
   each holding. No network at all.
2. **Optional on-device refresh:** the app calls Yahoo Finance, MFAPI.in, and
   the Joyalukkas endpoint directly from the phone, then caches the result in
   MMKV. No server involved. Manual entry remains available as a fallback.

The rest of the app works without either option; the portfolio just values at
cost until a price is entered.

## Biometric unlock

- Use `expo-local-authentication`.
- On first launch, after owner setup, offer “Enable fingerprint unlock”.
- If biometrics are unavailable, fall back to the device passcode.
- Lock on app launch and after a configurable background timeout.
- Store only the lock preference; never store a password.
- Settings can disable biometric unlock.

## Screens

### First launch

- Welcome
- Owner names (one or more)
- Optional biometric unlock
- “Start using WealthLedger”

### Tabs

- **Dashboard** — net worth, portfolio, cash, retirement, returns, allocation,
  trends.
- **Assets** — search, filters, asset cards.
- **Cash** — add/withdraw, activity.
- **FD** — list, detail, interest, withdrawal.
- **Retirement** — PF/PPF/NPS per owner.
- **Activity** — all transactions.
- **Settings** — owners, biometrics, import/export, clear data, about.

Asset detail is a stack screen from Assets. Add/edit forms can be stack screens
too.

## Directory layout

```text
mobile/
  app/
    _layout.tsx
    index.tsx
    onboarding.tsx
    unlock.tsx
    (tabs)/
      _layout.tsx
      index.tsx
      assets.tsx
      cash.tsx
      fd.tsx
      retirement.tsx
      transactions.tsx
      settings.tsx
    asset/[id].tsx
  src/
    domain/          pure portfolio calculations
    storage/         encrypted MMKV + schema migrations
    state/           Zustand store / repositories
    components/      NativeWind UI
    theme/           colors, spacing, typography
    types/           local data model
    import/          web JSON import
  assets/            icon, splash, adaptive icon
  app.json
  package.json
  tsconfig.json
```

## Milestones

1. **Scaffold:** Expo Router, NativeWind, theme, tabs, MMKV + SecureStore.
2. **Onboarding:** owner names, biometric opt-in, local DB creation.
3. **Domain core:** types, cash ledger, units/cost basis, valuation.
4. **Dashboard + assets** read-only, fully local.
5. **Cash + FD + retirement + transactions** read-only.
6. **Write flows:** buy/sell, cash, FD, retirement, owners.
7. **Import/export** web backup.
8. **Optional price refresh** or manual price editing.
9. **Polish + signed APK + GitHub Release.**

## Risks and guardrails

- **Logic duplication:** the web backend remains the reference; port functions
  with tests before wiring screens.
- **Data loss:** encrypted MMKV has no server copy. Export/import and a clear
  backup path are mandatory before v1.
- **Key loss:** if the SecureStore key is lost, the local database cannot be
  decrypted. The app must explain this and offer export.
- **Import compatibility:** the web backup uses integer IDs and JSON `details`.
  Build a migration map and test with a real backup.
- **Market data:** external providers can change or rate-limit. Keep manual
  prices and cached values.
- **No auth:** anyone with the unlocked phone can see the data. Biometrics and
  device encryption are the protection.

## Decisions

1. **Market prices:** fully manual/offline, or optional on-device refresh with
   manual fallback?
2. **Existing data:** import the web JSON backup, or start fresh?
3. **Minimum Android version:** default Android 8.0 (API 26).
4. **Application ID:** default `app.wealthledger.mobile`.
5. **App name:** default `WealthLedger`.
