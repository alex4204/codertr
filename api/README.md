# CodeRTR API

FastAPI backend for hands-free reviews of GitHub repositories, branches and pull requests: any public repository, and private ones the user can read through the GitHub App. PostgreSQL stores sign-in, reviews and calls in the `auth`, `reviews` and `voice` schemas.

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
- Register a [GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) with expiring user tokens enabled. Set `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET` to its OAuth credentials. Set `GITHUB_OAUTH_CALLBACK_URL` to the exact registered Next.js callback, normally `http://localhost:3000/auth/github/callback`. Give the app read-only **Contents**, **Pull requests** and **Metadata** repository permissions. Public repositories need no installation; private ones need the app installed on them. Set `GITHUB_APP_SLUG` to the app's URL name (`github.com/apps/<slug>`) so the repository picker can link to the installation page. After changing permissions, users approve them on GitHub before private reads work.
- Generate `GITHUB_TOKEN_ENCRYPTION_KEY` once with `uv run python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` and keep it in the backend env. All workers share this key.
- Set `ANTHROPIC_API_KEY` so completed reviews get a summary. `LLM_MODEL` picks the model as `provider:model` in [Pydantic AI's format](https://ai.pydantic.dev/models/); another provider also needs its key in `Config.llm_api_key` and its Pydantic AI extra installed.
- Set `ELEVENLABS_API_KEY` for [standalone Eleven Realtime](https://elevenlabs.io/docs/eleven-agents/guides/openai-realtime-compatibility). FastAPI requests a short-lived credential, and the browser connects directly to ElevenLabs.

Migrations create one schema per area: `0001_auth`, `0002_reviews` and `0003_voice`. Alembic keeps its version table in its own `migrations` schema. The migrations were last rewritten on 1 December 2026, so a database migrated before then must be reset with `docker compose down -v` and `docker compose up -d --wait db` from the repository root. That clears local accounts, sign-ins and reviews.

Then run from `api/`:

```powershell
uv run alembic upgrade head
uv run python dev.py
```

The launcher starts Uvicorn with reload at `http://127.0.0.1:8080`. Stop it with Ctrl+C. Swagger is at `/docs`. `GET /health` reports whether the app initialised successfully. The signed-in `GET /reviews/readiness` reports configuration availability. Neither endpoint probes providers. If `uv` is missing from PATH on this machine, use `py -3.13 -m uv`.

## Review flow

The [review API contract](app/routes/reviews/AGENTS.md) defines review creation, pinned reads, tools and results. FastAPI issues a short-lived client credential once per review. The browser connects directly to ElevenLabs over WebSocket and submits results to FastAPI through Next.js when the call ends.

`GET /reviews` returns the signed-in user's reviews in `data.reviews`, newest first. `DELETE /reviews/{id}` deletes one of them.

Review settings have code defaults. Config is grouped by prefix: `AUTH_*`, `GITHUB_*`, `ELEVENLABS_*`, `REVIEW_*` and `LLM_*` each fill one section of `Config` in `app/config.py`. Add an override to `api/.env` only when you need to change it.

| Optional override             | Default                      |
| ----------------------------- | ---------------------------- |
| `ELEVENLABS_REALTIME_MODEL`   | `eleven_realtime_v1_mini`    |
| `ELEVENLABS_REALTIME_VOICE`   | `nPczCjzI2devNBz1zQrb`       |
| `REVIEW_MAX_DURATION_SECONDS` | `600`                        |
| `REVIEW_CONCURRENT_CALLS`     | `5`                          |
| `REVIEW_DAILY_VOICE_MINUTES`  | `60`                         |
| `LLM_MODEL`                   | `anthropic:claude-haiku-5-5` |

`ELEVENLABS_REALTIME_VOICE` is the default reviewer voice, as an ElevenLabs voice ID (Brian by default). It must be one of the voices in the [user settings contract](app/routes/user/AGENTS.md), or the API starts unhealthy. Users can pick their own voice from that list. FastAPI requests a 60-second credential expiry. The database coordinates limits across API workers. `REVIEW_DAILY_VOICE_MINUTES` caps ElevenLabs time across all users per UTC day: each start reserves the full call duration and ending the call refunds unused time.

Review state, pinned commits, code references and submitted results survive API restarts. Reviews never expire; each stays until its owner deletes it. The browser submits the transcript when the call ends, and the API then writes the summary for a completed call. A tab crash before submission can lose that text. Raw audio and Realtime credentials stay out of the database.

## Authentication and requests

FastAPI owns GitHub OAuth and database-backed opaque sessions. See the [GitHub sign-in contract](app/routes/auth/AGENTS.md) for the browser callback, cookie and BFF contract. Mutations require an exact allowed `Origin`, `X-Requested-With: codertr-web` and JSON when there is a body. Cookie authentication and review ownership are checked separately.

The session cookie is HttpOnly and SameSite=Strict. HTTPS uses `__Host-session_id`; explicit local HTTP uses `session_id`. A separate five-minute SameSite=Lax cookie binds the OAuth callback to the initiating browser. Session TTL defaults to eight hours and ends at or before the GitHub access token's expiry. Sessions store the GitHub token with Fernet encryption and store only a hash of the opaque browser session ID.

The API removes expired sessions, OAuth attempts and sign-in rate counters in a background task every 30 seconds. Sign-in starts are limited to 60 per minute per visitor IP. Next.js reports that IP in `X-Forwarded-For`, which FastAPI trusts only from `TRUSTED_PROXY_IPS` (default `["127.0.0.1"]`).

## Structure and checks

- `app/main.py` composes the app and owns resource lifetimes.
- `app/routes/` defines HTTP routes and DTOs.
- `app/middleware/` holds the request middleware (proxy headers, logging, no-store, CORS, body limit) and, in `guards/`, the route guards (`require_auth` and `require_browser_origin`).
- `app/services/` holds the business rules: `auth` (sign-in and sessions), `reviews` (creating, reading and deleting reviews), `code` (browsing pinned code and checking highlights), `repositories` (the user's repositories, branches and pull requests for the picker) and `voice` (the call on a review, its highlights and results).
- `app/repositories/` holds database access, and `app/integrations/` the GitHub and ElevenLabs clients.
- `migrations/` owns the PostgreSQL `auth`, `reviews` and `voice` schemas.
- `tests/` covers API and integration behaviour through mocked providers.

Application JSON uses the `{success, data, error}` envelope. Clients branch on stable error codes and HTTP statuses. Swagger, OpenAPI and protocol responses keep their own formats.

```powershell
uv run ruff format --check .
uv run ruff check .
uv run mypy app
uv run pytest
```

For all PostgreSQL cases, set `TEST_DATABASE_URL` to a test admin connection that can create and drop disposable databases. Tests apply and check Alembic migrations against generated databases. CI supplies this connection. Tests mock GitHub and ElevenLabs calls.
