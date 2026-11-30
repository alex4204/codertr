# GitHub sign-in contract (`/auth`)

CodeRTR signs in through a **GitHub App** with OAuth user authorization and expiring user access tokens. FastAPI owns the code exchange, session issuance, token storage and authorization. Next.js owns browser navigation and forwards cookies to FastAPI.

These endpoints are the contract with the web app. Change this file only when the contract changes, and in the same commit as the code.

## Endpoints

| FastAPI endpoint             | Request                                              | Success `data`                           | Cookies                                                            |
| ---------------------------- | ---------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| `POST /auth/github/start`    | Empty body                                           | `{authorization_url: string}`            | Sets the temporary OAuth cookie                                    |
| `POST /auth/github/callback` | `{state, code}` or `{state, error: "access_denied"}` | `{user: {id, github_login}, expires_at}` | Clears the temporary cookie and sets the session cookie on success |
| `GET /auth/session`          | Session cookie                                       | `{user: {id, github_login}, expires_at}` |                                                                    |
| `POST /auth/logout`          | Session cookie if present                            | `{logged_out: true}`                     | Clears the session cookie                                          |
| `POST /auth/logout-all`      | Session cookie                                       | `{logged_out: true}`                     | Clears the session cookie                                          |

All responses use the shared envelope. `id` is a local UUID, `github_login` is a string and `expires_at` is an ISO timestamp. GitHub account IDs and credentials stay server-side.

## Browser flow

- **Start.** A server action calls `POST /auth/github/start`, forwarding the existing session cookie when present so FastAPI can rotate it. It relays the temporary `Set-Cookie`, then redirects only to `data.authorization_url` on `https://github.com`.
- **Visitor IP.** Every call forwards the visitor's IP in `X-Forwarded-For`. FastAPI rate-limits sign-in starts per visitor IP and trusts that header only from `TRUSTED_PROXY_IPS` (the Next.js server); from anyone else it uses the connecting address.
- **Callback.** The GitHub App's callback URL is `http://localhost:3000/auth/github/callback` in development. A Next.js **GET** Route Handler reads GitHub's `state` and `code` (or `error`) and posts them as JSON to the FastAPI **POST** endpoint, relaying `error: "access_denied"` for denied consent. It forwards the temporary cookie and preserves every upstream `Set-Cookie` header individually.
- **Callback headers.** The callback is a cross-site navigation from GitHub, so the upstream POST supplies the configured frontend `Origin` (`APP_ORIGIN`), `X-Requested-With: codertr-web` and `Content-Type: application/json`. Do not forward the browser's `Sec-Fetch-Site`. The nonce cookie, single-use state and PKCE authenticate the callback. Never retry a callback, and keep its query and body out of logs.
- **Landing.** The callback returns a no-store, no-referrer page on the app origin that navigates to `/reviews`, so the SameSite=Strict session cookie is sent on the first signed-in request. A redirect would keep the navigation cross-site. Failures go to `/login?error=<code>`, which shows fixed messages only.

## Cookies

| Cookie    | HTTPS name            | Local HTTP name | Attributes                                   |
| --------- | --------------------- | --------------- | -------------------------------------------- |
| OAuth try | `__Host-github_oauth` | `github_oauth`  | HttpOnly, SameSite=Lax, Path=/, five minutes |
| Session   | `__Host-session_id`   | `session_id`    | HttpOnly, SameSite=Strict, Path=/            |

Neither sets Domain. Production cookies are Secure. Relay attributes exactly as issued.

## Error codes

- `invalid_oauth_attempt` (400): expired, missing or replayed attempt.
- `github_oauth_denied` (400): the user cancelled on GitHub.
- `github_oauth_failed` (502): GitHub sign-in failed.
- `rate_limited` (429, with `Retry-After`): more than 60 starts a minute from one visitor IP.
- `payload_too_large` (413): a request body over 1 MiB.
- `auth_unavailable` (503): GitHub sign-in is not configured.
- `storage_unavailable` (503): the database is unavailable. Every endpoint can return it.
- `github_reauthorization_required` (401): returned by review GitHub calls. Offer the sign-in action directly, even if the local session can still show stored results.

## Settings

Backend: `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_CALLBACK_URL`, `GITHUB_TOKEN_ENCRYPTION_KEY`, `TRUSTED_PROXY_IPS`. Frontend: `API_BASE_URL`, `APP_ORIGIN`.
