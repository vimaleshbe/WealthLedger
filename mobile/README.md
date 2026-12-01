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

## Financial correctness

This is a money app; precision and invariants come before UI polish.

- Store money as **integer paise**, never floating-point rupees.
- Store units as **integer micro-units** (units × 1,000,000); gold grams × 10,000.
- Use `decimal.js` for XIRR, percentages, and intermediate division.
- Define rounding once:
  - display: Indian rupee formatting, round half-up at the display boundary;
  - GST, discount, making charge, and total paid: round at the same boundary as
    the web app;
  - FD and PPF: annual compounding, leap-day maturity handled explicitly.
- Treat business dates as local IST dates, not UTC timestamps. Market fetch
  times remain UTC.
- Invariants enforced in the domain layer:
  - cash never negative;
  - no sale above units held on that date;
  - no FD/PPF/NPS withdrawal above the balance;
  - entry value and units positive;
  - cost basis never negative.
- Recompute derived values from source entries; never edit cash, XIRR, or
  valuation directly.
- Property-based tests for money/units rounding and XIRR convergence.

## Data integrity

- SQLCipher with WAL, `foreign_keys=ON`, and a busy timeout.
- Every multi-table mutation runs in a transaction.
- IDs are UUIDs (text), not auto-increment integers, so exported data can be
  merged safely.
- Schema migrations are versioned and run inside a transaction.
- Before a migration, create a local backup of the encrypted database.
- On migration failure, keep the old database and show a recovery screen.
- Run `PRAGMA quick_check` on startup; offer diagnostics if it fails.
- Export includes a schema version. Import validates it before writing.
- Daily portfolio/XIRR snapshots are stored so trend charts work offline.
- Derived data is recomputed after every write and on a daily rollover.
- No silent data repair: surface integrity errors instead of guessing.

### Key loss and recovery

- The SQLCipher key lives in SecureStore/Android Keystore.
- If the key is lost or invalidated, the database cannot be decrypted.
- The app must explain this during onboarding and prompt for regular encrypted
  exports.
- Export/import is the only recovery path; there is no server and no cloud
  backup.

## Security and privacy

- **Always required unlock:** biometrics with device-credential fallback.
- Lock on cold start and after 30 seconds in the background.
- If no biometrics and no device credential are enrolled, block the app and
  send the user to Android security settings. No skip.
- `FLAG_SECURE` / `expo-screen-capture`: block screenshots and hide the app
  switcher snapshot.
- Hide sensitive content while backgrounded; show a neutral lock screen.
- Store the SQLCipher key in SecureStore; never log it.
- Disable Android auto-backup for the encrypted DB and key (`allowBackup=false`
  or backup rules).
- Network:
  - HTTPS only; no cleartext traffic;
  - only the optional market-data endpoints are contacted;
  - provider errors never leak portfolio data.
- No analytics, no telemetry, no third-party SDKs that collect data.
- Local diagnostics are opt-in and must be exportable without PII.
- Dependency audit and lockfile review before each release.
- Mobile code is distributed under the repository's PolyForm Noncommercial
  license; commercial distribution requires the same commercial license as the
  web app.

## Performance budget

120Hz is an acceptance criterion, not a best-effort goal.

| Metric | Target |
| --- | --- |
| Frame budget at 120Hz | 8.33 ms |
| Janky frames during normal scroll | < 1% |
| Cold start | < 2 s on a mid-range Android phone |
| Warm start | < 500 ms |
| Tab switch | < 100 ms |
| Chart interaction | 120Hz, no JS-thread stalls |
| Release APK | Measure and keep under a stated budget after first build |

- Test on real 120Hz devices: Pixel 8/9 and a Galaxy S23/S24 class device.
- Also test a 60Hz low/mid-range device for graceful behavior.
- Use Android Studio Profiler, Perfetto, and `react-native-performance`.
- If the 120Hz bar is not met after profiling, switch the UI to native
  Kotlin/Compose. Do not ship a janky React Native UI and call it 120Hz.

## Testing matrix

- **Domain:** unit tests for cash, cost basis, valuation, FD, retirement, gold,
  XIRR, CAGR; property-based tests for rounding and convergence.
- **Database:** migrations from every schema version, foreign keys, transaction
  rollback, encrypted open/close, key-loss handling.
- **UI:** React Native Testing Library for forms, validation, empty states, lock
  screen.
- **E2E:** Maestro flows for onboarding, add cash, add asset, buy/sell, export,
  lock/unlock.
- **Performance:** startup, scroll, chart interaction on 60Hz and 120Hz.
- **Accessibility:** TalkBack, dynamic type, contrast, 48dp targets.
- **Devices:** Android 8, 10, 12, 14, and the current release; 16KB page-size
  device/emulator.
- **Data safety:** tests use throwaway databases; never point tests at exported
  user data.

## CI/CD and release

- GitHub Actions:
  - `npm ci`;
  - TypeScript typecheck and lint;
  - unit/component tests;
  - Expo prebuild;
  - Gradle assembleRelease;
  - signing from encrypted secrets;
  - upload artifact and attach APK to a GitHub Release on tag.
- Protect release tags and signing secrets.
- Never commit the keystore, `local.properties`, or `.env`.
- Version: `versionName` matches the web release; `versionCode` increments on
  every release.
- Target Android 36, min API 26, and verify 16KB page-size support for native
  libraries.
- Release notes include install steps, checksum, Android requirements, and known
  issues.
- No Play Store in v1; GitHub Releases is the distribution channel.

## Accessibility and localization

- English only in v1; INR only, formatted with `en-IN` lakh/crore grouping.
- TalkBack labels for every interactive control.
- Dynamic font scaling without clipped layouts.
- 48dp minimum touch targets; visible focus states.
- Reduced-motion setting respected.
- Haptics optional and subtle.
- Dark mode and high-contrast support.
- Charts have text alternatives and readable summaries.
- Dates use a consistent `dd MMM yyyy` format; no ambiguous numeric dates.

## Observability

- No analytics and no remote crash reporting by default.
- Local structured logs with no amounts, owner names, or portfolio details.
- An opt-in diagnostics export for bug reports.
- React error boundaries around every tab and form.
- A visible “something went wrong” state with retry, not a blank screen.
- Database migration and integrity failures surface a recovery screen with
  export/import instructions.

## Out of scope for v1

- Server sync.
- Login/accounts.
- Cloud backup.
- Web import.
- Multi-device sync.
- Push notifications.
- iOS-specific UX (the React Native code may still run on iOS later).
