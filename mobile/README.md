# WealthLedger Mobile

**Status: planning.** No mobile app code yet.

The goal is a private Android app for a self-hosted WealthLedger server. It should
connect to your own URL, sign in with your own account, and show the same
portfolio data as the web app — without a cloud account or a second copy of your
data.

## Recommended path

### Phase 1 — Android shell (fastest)

Use **Capacitor** with a tiny native shell:

1. The app starts on a **server setup** screen.
2. The user enters their WealthLedger URL, e.g. `https://wealth.example.com`.
3. The shell opens that URL in an Android WebView.
4. The existing responsive React app runs exactly as it does in a browser.
5. Cookies, CSRF, login, charts, and navigation work because the WebView is
   same-origin with the server.

This ships a real installable APK in days, not weeks, and reuses 100% of the
current UI.

**Trade-offs:** it is a WebView app. It is not offline-first, and native
features such as biometrics or background sync need extra plugins.

### Phase 2 — Native client (if needed)

Build a **React Native + Expo** client when we want:

- native navigation and gestures;
- offline read cache;
- biometric unlock;
- native charts;
- a shared Android/iOS codebase;
- better control over session storage.

This is a new UI, not a wrapper around the existing React DOM components.
Budget 2–4 weeks for a useful v1.

## Options

| Option | Reuse | Pros | Cons | Effort |
| --- | --- | --- | --- | --- |
| **Capacitor shell** | Full web UI | Fastest, same auth/session, same charts, one codebase | WebView feel; limited offline; native extras need plugins | 3–5 days |
| **React Native + Expo** | API only | Native UX, offline cache, biometrics, Android + iOS | New UI; cookie/CSRF handling; more maintenance | 2–4 weeks |
| **Native Kotlin + Compose** | API only | Best Android integration and performance | Android only; slowest; duplicate UI work | 3–5 weeks |
| **PWA only** | Full web UI | No app store; instant updates | Not a real APK; no native capabilities | 1 day |

**Recommendation:** ship the Capacitor shell first, then decide whether a native
client is worth the extra maintenance.

## What the app must do

### Setup

- Ask for the server URL.
- Validate it (`/health`, `/api/v1/auth/status`).
- Require HTTPS by default; allow LAN HTTP only with an explicit warning.
- Remember the server URL locally.

### Authentication

- `POST /api/v1/auth/login` with username/password.
- Store the session cookie and `csrf_token` securely.
- Send `X-CSRF-Token` on every `POST`, `PUT`, `PATCH`, `DELETE`.
- Handle session expiry by returning to the login screen.
- Support first-run setup (`setup_required`) if the server has no account yet.

### Screens

- Dashboard: net worth, portfolio, cash, retirement, returns, charts.
- Assets: search, filters, asset cards.
- Asset detail: valuation, history, buy/sell.
- Cash: add/withdraw, activity.
- FD: list, detail, add interest/withdraw.
- Retirement: PF/PPF/NPS per owner.
- Transactions: searchable list.
- Settings: owners, server URL, sign out.
- Sync: refresh prices/NAVs/gold rates.

### v1 non-goals

- Offline writes.
- Push notifications.
- Multiple server profiles.
- Biometrics (Phase 2).
- iOS (same code path only if we choose React Native).

## API and auth notes

- API prefix: `/api/v1`.
- Public endpoints: `/auth/status`, `/auth/setup`, `/auth/login`.
- `POST /auth/login` returns `csrf_token` and sets an HttpOnly session cookie.
- Mutations require the CSRF header.
- `/docs`, `/redoc`, and `/openapi.json` are disabled in production.
- A WebView loading the server URL keeps cookies and CSRF working without CORS
  changes.
- A bundled SPA calling a remote API would need CORS, cookie, and SameSite work.
  Avoid that for v1.
- Android 9+ blocks cleartext HTTP by default. Use HTTPS with a valid
  certificate, or add an explicit network-security exception for a LAN server.
- Never store passwords. Store only the session cookie/CSRF token in
  `EncryptedSharedPreferences` (native) or the WebView cookie jar (shell).

## Android build and release

- Application ID: `app.wealthledger.mobile` (decide before first release).
- Min SDK: Android 8.0 (API 26) or 9.0 (API 28); target the current Play Store
  requirement.
- Signing keystore: generated locally and **never committed**.
- Distribution:
  - **GitHub Releases** for sideloading (best fit for a self-hosted app).
  - Google Play optional; requires a privacy policy, data-safety form, and a
    reviewable store listing.
- The app should link to the self-hosted server; it does not ship portfolio data.
- Keep the app version aligned with the web release, e.g. `1.0.0`.

## Proposed folder layout

```text
mobile/
  README.md            this plan
  app/                 Capacitor/React Native source (when chosen)
  android/             generated Android project (when chosen)
  resources/           icon, splash, store assets
  scripts/             build/sign helpers
```

## Milestones

1. Pick the stack and scaffold.
2. Server URL + login + session persistence.
3. Dashboard + assets read-only.
4. Cash/FD/retirement/entries write flows.
5. Android navigation, error/empty/offline states, icons/splash.
6. Signed APK and GitHub release.
7. Optional native React Native client.

## Decisions needed

1. **Stack:** Capacitor shell (recommended for v1) vs React Native/Expo vs
   native Kotlin.
2. **Distribution:** GitHub Releases APK vs Google Play.
3. **Offline:** online-only v1, or offline read cache from day one.
4. **Minimum Android version.**
5. **Application ID and app name.**

## Notes

- The web app already has responsive mobile navigation, so the shell can be
  usable immediately.
- The backend stays unchanged for the shell; native clients may later benefit
  from a token-based auth endpoint or an OpenAPI-generated TypeScript client.
- Do not put the live database, credentials, or real portfolio screenshots in
  the mobile repository.
