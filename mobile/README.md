# WealthLedger Mobile

**Status: architecture chosen, implementation not started.**

- **Stack:** React Native + Expo (Android first)
- **Distribution:** signed APK via GitHub Releases
- **Offline:** read-only cache from day one
- **Auth:** self-hosted server, no cloud account
- **Data:** never ships portfolio data; the app connects to the user's server

## Why React Native + Expo

- One codebase for Android and iOS.
- Native navigation, gestures, secure storage, and offline cache.
- Expo Router gives file-based routing similar to the web app.
- EAS Build or local Gradle can produce a signed APK.
- The existing FastAPI API stays the source of truth.

A Capacitor WebView shell would be faster, but it would not deliver the native
feel, offline cache, or biometric options we want.

## Architecture

```text
Expo Router
  ├── setup (server URL)
  ├── login
  ├── tabs
  │   ├── dashboard
  │   ├── assets
  │   ├── cash
  │   ├── fd
  │   ├── retirement
  │   ├── transactions
  │   └── settings
  └── asset/[id]
```

### Libraries

| Concern | Choice |
| --- | --- |
| Navigation | `expo-router` |
| Data fetching | `@tanstack/react-query` |
| Offline cache | `@tanstack/query-async-storage-persister` + `@react-native-async-storage/async-storage` |
| Session storage | `expo-secure-store` |
| Cookie handling | `@react-native-cookies/cookies` (native dev build) |
| Connectivity | `@react-native-community/netinfo` |
| Charts | `react-native-gifted-charts` |
| Icons | `@expo/vector-icons` |
| UI | `nativewind` or `react-native-paper` (decision below) |
| Build | `expo prebuild` + Gradle, or EAS Build |

### Server URL

The app is self-hosted, so the server URL cannot be hardcoded.

1. On first launch, ask for the server URL.
2. Validate `GET /health` and `GET /api/v1/auth/status`.
3. Save the URL in `expo-secure-store`.
4. Require HTTPS by default. Allow HTTP on a LAN only with an explicit warning
   and an Android network-security exception.
5. Allow changing the server URL later from Settings.

### Authentication

The API uses a session cookie plus a CSRF token.

1. `POST /api/v1/auth/login` with username/password.
2. Store the `csrf_token` in `expo-secure-store`.
3. Persist the session cookie with the native cookie store.
4. Send the cookie on every API request.
5. Send `X-CSRF-Token` on `POST`, `PUT`, `PATCH`, and `DELETE`.
6. On 401, clear the session and go to Login.
7. On logout, call `/auth/logout`, clear the cookie, SecureStore, and cache.

If the native cookie jar proves unreliable, add a mobile bearer-token endpoint:

```text
POST /api/v1/auth/mobile/login  -> { token, csrf_token, expires_at }
POST /api/v1/auth/mobile/logout
```

A bearer token avoids cookies entirely and is easier to store in SecureStore.
It is a backend change and needs its own table, hashing, expiry, and tests.

### Read-only offline cache

- Persist TanStack Query results to AsyncStorage, keyed by server URL and user.
- On launch, render the last cached dashboard/assets immediately.
- Show a clear “Offline — showing last saved data” banner.
- Refetch when the app returns to the foreground or the network returns.
- Disable mutations while offline; never queue writes in v1.
- Clear the cache on logout or server change.
- Add a “Clear cached data” action in Settings.

**Security note:** portfolio data is sensitive. The v1 cache is app-private but
not encrypted. If we want stronger protection, use encrypted MMKV with the key
in SecureStore. This is a decision below.

### Mutations

The first version can be read-only. Then add:

- buy/sell entries;
- cash deposit/withdraw;
- FD interest/withdraw;
- PPF/NPS entries;
- owner add/rename/delete.

All mutations require a connection. On success, invalidate the relevant queries
and update the cache.

## Screens

### Setup

- Server URL input
- “Test connection” button
- HTTPS/LAN warnings
- Save and continue

### Login

- Username/password
- First-run setup screen when `setup_required` is true
- Session-expired message

### Dashboard

- Net worth, total portfolio, cash, retirement
- Portfolio/equity/gold XIRR and CAGR
- Allocation chart
- Net-worth trend
- XIRR trend
- Pull to refresh
- Offline banner

### Assets

- Search and filters
- Asset cards with invested/current value
- Asset detail with history
- Buy/sell actions in a later milestone

### Cash, FD, Retirement, Transactions, Settings

Mirror the web app's information architecture. Settings includes server URL,
owners, cache controls, and sign out.

## Directory layout

```text
mobile/
  app/
    _layout.tsx
    index.tsx
    setup.tsx
    login.tsx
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
    api/
      client.ts
      auth.ts
      dashboard.ts
      assets.ts
      cash.ts
      fd.ts
      retirement.ts
      transactions.ts
      owners.ts
    auth/session.ts
    cache/queryClient.ts
    components/
    theme/
    types/
  assets/             icon, splash, adaptive icon
  app.json
  package.json
  tsconfig.json
```

## Milestones

1. **Scaffold:** Expo Router, theme, tabs, API base, lint/typecheck.
2. **Connection:** server URL setup, health check, login, secure session.
3. **Read:** dashboard + assets with cache and offline banner.
4. **Read:** asset detail, cash, FD, retirement, transactions, settings.
5. **Write:** buy/sell, cash, FD, retirement, owners.
6. **Polish:** icons, splash, empty/error states, Android back behavior.
7. **Release:** signed APK, GitHub Release, install instructions.

## Distribution

- Application ID: `app.wealthledger.mobile` (confirm before first release).
- Min SDK: Android 8.0 (API 26). Target the current Play requirement.
- Build a signed APK/AAB locally or with EAS Build.
- Upload the APK to a GitHub Release.
- Never commit the keystore or `local.properties`.
- Do not ship a database, credentials, or real portfolio data with the app.

## Decisions still open

1. **Auth:** native cookie jar + CSRF, or add a mobile bearer-token endpoint.
2. **Cache security:** app-private AsyncStorage, or encrypted MMKV.
3. **UI kit:** NativeWind (match the web theme) or React Native Paper
   (Material components, faster to build).
4. **Minimum Android version.**
5. **Application ID and app name.**
