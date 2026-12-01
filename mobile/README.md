# WealthLedger Mobile — Final Plan

**Status: architecture finalized. Implementation not started.**

Android-first, local-only WealthLedger. No server, no login, no API, no cloud.
The phone is the source of truth.

## Decision log

| Decision | Choice |
| --- | --- |
| Framework | React Native 0.88 + Expo SDK 58, New Architecture, Hermes |
| Native usage | React Native with native modules/components; no WebView, no DOM |
| Styling | NativeWind, indigo/emerald theme |
| Local database | OP-SQLite + SQLCipher + Drizzle ORM |
| DB key | Android Keystore via `expo-secure-store` |
| Unlock | Required biometrics/device credential |
| Lock timing | Cold start + 30-second background grace |
| Offline | Full local app; optional on-device price refresh |
| Import | Start fresh; local JSON export/import for backups |
| Distribution | Signed APK via GitHub Releases |
| App ID | `app.wealthledger.mobile` |
| Min/target SDK | API 26 / API 36 |

**Room note:** Room is Kotlin-only and cannot run in React Native. OP-SQLite +
SQLCipher + Drizzle is the React Native equivalent: native encrypted SQLite,
typed schema, migrations, and reactive queries. If you later want Room
literally, we switch to native Kotlin + Jetpack Compose.

## 120Hz and performance

120Hz is a first-class requirement, not an afterthought.

1. **Request the highest display mode** in Android at startup via an Expo config
   plugin:
   - choose the supported `Display.Mode` with the highest refresh rate at the
     same resolution;
   - set `WindowManager.LayoutParams.preferredDisplayModeId`;
   - let the OS throttle for battery/thermal reasons.
2. **Keep motion on the UI thread:** Reanimated 4 for gestures, transitions,
   and shared elements. No JS-driven animation loops.
3. **Use native-feeling, high-performance primitives:**
   - native stack navigation via `react-native-screens`;
   - FlashList v2 for assets/transactions;
   - Victory Native XL + Skia for charts;
   - `expo-image` for images;
   - native date pickers, pickers, sheets, and haptics.
4. **Reduce work per frame:**
   - stable UI models and `React.memo`;
   - Zustand selectors or focused context;
   - `useDeferredValue` for search;
   - downsampled chart data;
   - avoid layout animations (`graphicsLayer` equivalents in RN).
5. **Measure on a real 120Hz device:** Android Studio Profiler, Perfetto,
   `react-native-performance`, and frame-timing checks. An emulator cannot prove
   120Hz smoothness.
6. **Startup and release:** Hermes, R8, lazy route loading, minimal startup work,
   release-mode profiling.

If React Native cannot meet the 120Hz/UX bar after profiling, the fallback is a
native Kotlin/Compose app. That is an explicit escape hatch, not the current
plan.

## Local data

### Database

- OP-SQLite with the SQLCipher compilation target.
- Drizzle ORM for typed schema and migrations.
- Encrypted database key generated once, stored in SecureStore.
- If the key is lost, the database cannot be decrypted; export/backup is
  mandatory.
- Money stored as integer paise (`Long`/number), never floats.
- Dates stored as ISO `LocalDate` strings.
- JSON detail fields for FD terms, gold invoice, PF components, NPS NAV, etc.

### Tables

```text
owner          id, name, is_default, sort_order
asset          id, owner_id, name, type, category, symbol, details_json, notes
entry          id, asset_id, date, value_paise, units, type,
               affects_cash, cash_value_paise, details_json, notes
market_price   asset_type, symbol, price, fetched_at, source
settings       key, value
```

Derived data (cash, cost basis, valuation, XIRR, snapshots) is computed, not
stored as source data.

### Backup

- JSON export of owners, assets, entries, settings, and market cache.
- Import/restore from the exported JSON.
- Export is unencrypted by default; warn clearly. Encrypted export can come
  later.
- No server and no web import in v1.

## Security and unlock

- **No login.** First launch asks for owner names only.
- **Biometrics are required to use the app.**
  - `expo-local-authentication` with device-credential fallback.
  - Prompt on cold start and after 30 seconds in the background.
  - If no biometrics and no device credential are configured, block the app and
    send the user to Android security settings.
  - No skip button.
- **Screen privacy:** `FLAG_SECURE` / `expo-screen-capture` to block screenshots
  and hide content in the app switcher.
- Hide sensitive content while backgrounded; show a neutral lock screen.
- SQLCipher encryption key in SecureStore/Android Keystore.
- No analytics, no telemetry, no server calls except optional price refresh.

## UX

- Material/Android-native patterns with the WealthLedger indigo/emerald theme.
- Edge-to-edge layout, predictive back, native transitions.
- Adaptive layouts for phones, tablets, and foldables.
- Dark mode; dynamic color optional.
- 48dp touch targets, TalkBack labels, dynamic type, high contrast.
- Native date pickers, pickers, sheets, share sheet, and haptics.
- Skeleton loading, empty states, error states, pull-to-refresh.
- No blocking spinners for local reads; SQLite queries are fast.

## Screens

```text
Onboarding
  Welcome
  Owner names
  Biometric setup
Unlock
  Biometric/device credential gate
Tabs
  Dashboard
  Assets
    Asset detail
    Buy/Sell
  Cash
  FD
    FD detail
  Retirement
    PF / PPF / NPS account
  Transactions
  Settings
```

Dashboard: net worth, portfolio, cash, retirement, portfolio/equity/gold XIRR
and CAGR, allocation, net-worth trend, XIRR trend.

Settings: biometrics, export/import, clear data, price refresh preference,
about, app version.

## Market data

- Manual prices are always available.
- Optional on-device refresh:
  - Yahoo Finance for stocks;
  - MFAPI.in for mutual funds;
  - Joyalukkas for gold rates.
- Fetch directly from the phone; cache in `market_price`.
- Manual refresh plus optional background refresh via `expo-background-task`
  (WorkManager).
- If a provider fails, keep the last cached value.

## Domain logic to port

- cash ledger and cash effects;
- units and moving-average cost basis;
- valuation for stocks, funds, FD, gold, retirement, real estate, bank;
- XIRR (Newton–Raphson + bisection fallback);
- CAGR vs absolute return;
- FD interest and maturity;
- PF/PPF/NPS balances;
- gold invoice breakdown;
- dashboard summary, allocation, trends;
- validation: no negative cash, no overselling, no over-withdrawal.

Pure TypeScript modules under `src/domain/`, unit-tested against the web
formulas.

## Build and release

- Expo prebuild + Gradle, or EAS Build.
- Native dev build required (OP-SQLite, SQLCipher, config plugin).
- Signed APK uploaded to GitHub Releases.
- Keystore and `local.properties` never committed.
- Version aligned with the web release: `1.0.0`.
- Release notes include install steps and Android requirements.

## Milestones

1. **Scaffold:** Expo Router, NativeWind, theme, tabs, OP-SQLite + Drizzle.
2. **Onboarding + lock:** owner names, biometric enrollment, 30s lock.
3. **Domain core:** types, cash ledger, units/cost basis, valuation, tests.
4. **Dashboard + assets** read-only.
5. **Cash + FD + retirement + transactions** read-only.
6. **Write flows:** buy/sell, cash, FD, retirement, owners.
7. **Price refresh + export/import.**
8. **120Hz profiling, accessibility, icons/splash, signed APK, release.**

## Risks and guardrails

- **React Native performance ceiling:** profile early on a 120Hz device; switch
  to Kotlin/Compose if the bar is not met.
- **SQLCipher/OP-SQLite native build:** verify the SQLCipher target and
  migrations before building UI.
- **Key loss:** encrypted data is unrecoverable without the key; export/backup
  must be prominent.
- **Logic duplication:** port and test domain functions before wiring screens.
- **OS throttling:** 120Hz can be reduced by battery/thermal settings; respect
  the system and do not fake smoothness.
- **No account recovery:** no server means no remote backup; local export is the
  recovery path.

## Out of scope for v1

- Server sync.
- Login/accounts.
- Cloud backup.
- Web import.
- Multi-device sync.
- Push notifications.
- iOS-specific UX (the React Native code may still run on iOS later).
