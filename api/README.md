# CodeRTR API

FastAPI backend for hands-free reviews of public GitHub repositories, branches and pull requests. The existing PostgreSQL database stores authentication and review sessions in the `auth` and `reviews` schemas.

## Local setup

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and start Docker Desktop. From the repository root run:

```powershell
docker compose up -d --wait db
cd api
uv sync --locked
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Configure `api/.env` before starting:

- `DATABASE_URL` points to the local PostgreSQL instance. The example matches the default Docker Compose settings.
- For local plain HTTP use `AUTH_COOKIE_SECURE=false`. Set `CORS_ORIGINS` to the exact frontend origin, normally `["http://localhost:3000"]`.
- Register a [GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) with expiring user tokens enabled. Set `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET` to its OAuth credentials. Set `GITHUB_OAUTH_CALLBACK_URL` to the exact registered Next.js callback, normally `http://localhost:3000/auth/github/callback`. Public repo reviews use the GitHub App's implicit public read access.
- Generate `GITHUB_TOKEN_ENCRYPTION_KEY` once with `uv run python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` and keep it in the backend env. All workers share this key.
- Set `ELEVENLABS_API_KEY` for [standalone Eleven Realtime](https://elevenlabs.io/docs/eleven-agents/guides/openai-realtime-compatibility). FastAPI requests a short-lived credential, and the browser connects directly to ElevenLabs.

The GitHub cutover rewrites `0001_auth_sessions`. If your local database previously ran the OTP migration, reset the project database before running the commands below. Resetting it clears existing local accounts, sessions and reviews.

Then run from `api/`:

```powershell
uv run alembic upgrade head
uv run python dev.py
```

The launcher starts Uvicorn with reload at `http://127.0.0.1:8080`. Stop it with Ctrl+C. Swagger is at `/docs`. `GET /health` reports whether the app initialised successfully. The signed-in `GET /reviews/readiness` reports configuration availability. Neither endpoint probes providers. If `uv` is missing from PATH on this machine, use `py -3.13 -m uv`.

## Review flow

The [review API contract](../AGENTS-CONTEXT-SHARE.md#review-api-contract) defines review creation, pinned reads, tools and results. Creation requires a UUID `Idempotency-Key`. FastAPI issues a short-lived client credential once per review. The browser connects directly to ElevenLabs over WebSocket and submits results to FastAPI through Next.js when the call ends.

`GET /reviews` returns the signed-in user's unexpired reviews in `data.reviews`, newest first.

Review settings have code defaults. Add an override to `api/.env` only when you need to change it.

| Optional override                | Default                   |
| -------------------------------- | ------------------------- |
| `ELEVENLABS_REALTIME_MODEL`      | `eleven_realtime_v1_mini` |
| `ELEVENLABS_REALTIME_VOICE`      | `brian`                   |
| `REVIEW_MAX_DURATION_SECONDS`    | `600`                     |
| `CONCURRENT_REVIEWS`             | `5`                       |
| `SESSION_TTL_SECONDS`            | `7200`                    |
| `SESSION_CAPACITY`               | `100`                     |
| `CREATIONS_PER_MINUTE`           | `20`                      |
| `CREATIONS_PER_OWNER_PER_MINUTE` | `3`                       |

FastAPI requests a 60-second credential expiry. The database coordinates limits across API workers.

Review state, pinned commits, code references and submitted results survive API restarts. The store defaults to 100 retained records with a two-hour expiry from creation, extended when an in-progress call needs time to finish. FastAPI removes expired rows during background cleanup. The browser submits the transcript and optional summary when the call ends. A tab crash before submission can lose that text. Raw audio and Realtime credentials stay out of the database.

## Authentication and requests

FastAPI owns GitHub OAuth and database-backed opaque sessions. See the [GitHub sign-in contract](../AGENTS-CONTEXT-SHARE.md#github-sign-in-contract) for the browser callback, cookie and BFF contract. Mutations require an exact allowed `Origin`, `X-Requested-With: codertr-web` and JSON when there is a body. Cookie authentication and review ownership are checked separately.

The session cookie is HttpOnly and SameSite=Strict. HTTPS uses `__Host-session_id`; explicit local HTTP uses `session_id`. A separate five-minute SameSite=Lax cookie binds the OAuth callback to the initiating browser. Session TTL defaults to eight hours and ends at or before the GitHub access token's expiry. Sessions store the GitHub token with Fernet encryption and store only a hash of the opaque browser session ID.

The API periodically removes expired sessions, OAuth attempts and rate counters. `uv run python cleanup_auth.py` can run that cleanup on demand. Sign-in starts are limited to 60 per minute per address seen by FastAPI, which can be a shared bucket behind a proxy.

## Structure and checks

- `app/main.py` composes the app and owns resource lifetimes.
- `app/routes/reviews/` defines HTTP routes and DTOs.
- `app/services/reviews/` owns review rules, temporary state, and results.
- `app/integrations/` contains GitHub and ElevenLabs clients.
- `migrations/` owns the PostgreSQL `auth` and `reviews` schemas.
- `tests/` covers API and integration behaviour through mocked providers.

Application JSON uses the `{success, data, error}` envelope. Clients branch on stable error codes and HTTP statuses. Swagger, OpenAPI and protocol responses keep their own formats.

```powershell
uv run ruff format --check .
uv run ruff check .
uv run mypy app dev.py cleanup_auth.py
uv run pytest
```

For all PostgreSQL cases, set `TEST_DATABASE_URL` to a test admin connection that can create and drop disposable databases. Tests apply and check Alembic migrations against generated databases. CI supplies this connection. Tests mock email, GitHub and ElevenLabs calls.
