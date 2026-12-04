# CodeRTR API

The FastAPI backend of [CodeRTR](../README.md), a voice reviewer for GitHub repositories, branches and pull requests. It owns everything that matters: sign-in, who can read what, every call to GitHub, the reviewer's instructions and tools, the limits on voice time, and the reviews themselves. The [frontend](../web/README.md) only shows what this API says.

This README explains how it's put together and why, then how to run it.

## Stack

| Area       | Choice                                                                      |
| ---------- | --------------------------------------------------------------------------- |
| Framework  | FastAPI on Uvicorn, Python 3.12                                             |
| Validation | Pydantic 2 for every request, response, provider payload and setting        |
| Database   | PostgreSQL 17 through SQLAlchemy 2 (async) and asyncpg, migrated by Alembic |
| GitHub     | A GitHub App, called over `httpx` with each user's own token                |
| Voice      | ElevenLabs Realtime, through the official SDK                               |
| Summaries  | Pydantic AI, with `anthropic:claude-haiku-5-5` by default                   |
| Security   | `cryptography` (Fernet) for GitHub tokens, SHA-256 for session IDs          |
| Tooling    | uv, Ruff, mypy in strict mode, pytest against real PostgreSQL               |

## Architecture

Requests pass through middleware, then a route's guards, then a thin route handler that calls one service. Services hold the rules. Repositories hold the SQL. Integrations hold the provider clients.

```mermaid
flowchart TB
    request(["Request from Next.js"])

    subgraph middleware["Middleware, outermost first"]
        direction LR
        proxy["Trusted proxy<br/>headers"] --> log["Request ID<br/>and log"] --> nostore["no-store"] --> cors["CORS"] --> limit["1 MiB<br/>body limit"]
    end

    subgraph routes["Routes"]
        guards["Guards: session,<br/>browser origin"]
        handlers["Handlers and DTOs"]
    end

    subgraph services["Services"]
        direction LR
        auth["auth"]
        reviews["reviews"]
        code["code"]
        voice["voice"]
        summaries["summaries"]
        user["user"]
    end

    subgraph data["Repositories"]
        repos[("PostgreSQL<br/>auth, reviews, voice,<br/>settings schemas")]
    end

    subgraph integrations["Integrations"]
        direction LR
        github["GitHub"]
        eleven["ElevenLabs"]
        llm["LLM"]
    end

    request --> middleware --> guards --> handlers --> services
    services --> data
    services --> integrations
```

Each service gets only what it needs, passed in when the app is built in [`main.py`](app/main.py): its config section, the transaction factory, the clients it calls and the other services it depends on. Code reads depend on reviews; the voice service depends on reviews, code and user settings. Nothing reaches for a global, so tests build the same app with fake providers.

**Every response has the same shape.** Success is `{success: true, data: {...}, error: null}`; failure is `{success: false, data: null, error: {code, message}}`, with a meaningful HTTP status. Codes such as `review_not_found` and `daily_budget_reached` are stable, so the frontend branches on them, never on the message. Unexpected errors come back as a generic `internal_error`, with the detail only in the log.

**It starts unhealthy rather than not at all.** If the config is invalid, `create_app` logs which fields are wrong (never their values, which can be secrets) and serves only `GET /health`, returning 503. A bad deploy is visible straight away instead of failing on the first real request.

## Decisions and why

### Every limit is checked where it's stored

Voice time costs money and each user's reviews take space, so the limits have to hold even when requests arrive at the same moment, on different workers. Each limit is a "count, then insert" check, which two requests can both pass if they run side by side. So each one runs inside a single transaction, under a PostgreSQL advisory lock that only that kind of change takes ([`locks.py`](app/repositories/locks.py)):

- **Call slots and the daily budget.** Starting a call takes the call-slot lock, counts the calls that still hold a slot, and checks today's voice time. If both have room, it reserves a slot and charges the budget in the same transaction. Five calls can run at once and all users share 60 minutes a day, by default.
- **Reviews per user.** Creating a review takes a lock keyed by its owner and rechecks their count of 30. Different users never wait for each other.

The locks are transaction-level, so they're released on commit or rollback and can't leak. Slow provider calls run outside these transactions, so nobody waits on GitHub or ElevenLabs while holding one.

**Charged up front, refunded at the end.** A call is charged its full length when it starts, and ending it lowers the charge to the time it actually ran. A tab that crashes mid-call has already paid, so it can't spend time the budget never counted. A failed credential request charges nothing. Usage has no foreign key to reviews, so deleting a review never gives its time back.

**Nothing waits for the browser to clean up.** A call's slot expires on its own at its deadline, and a call that never reports its end reads as `interrupted` 30 seconds after its maximum length. A closed laptop never holds a slot or leaves a review stuck.

### Sign-in

FastAPI owns GitHub sign-in end to end; the [sign-in contract](app/routes/auth/AGENTS.md) has the details.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Next.js
    participant A as FastAPI
    participant G as GitHub

    B->>N: Continue with GitHub
    N->>A: POST /auth/github/start
    Note over A: Store hashed state and nonce,<br/>encrypted PKCE verifier
    A-->>B: Nonce cookie (5 min), GitHub URL
    B->>G: Authorise
    G-->>N: Callback with state and code
    N->>A: POST /auth/github/callback, with the nonce cookie
    Note over A: Claim the attempt once:<br/>state and nonce must both match
    A->>G: Exchange code with the PKCE verifier
    A-->>B: Session cookie
```

- **The callback is bound to the browser that started it.** A single-use state, a nonce in a short-lived cookie and PKCE all have to match. A stolen callback link is useless in another browser, and a replayed one fails because the attempt is claimed with an atomic `DELETE … RETURNING`.
- **Hashed or encrypted, depending on use.** The session ID only ever needs comparing, so the database stores its SHA-256 hash, and a database leak gives nobody a working session. The GitHub token has to be used, so it's encrypted with Fernet under a key that only exists in the environment.
- **Sessions can't outlive their token.** A session lasts eight hours, or until the GitHub token expires if that's sooner. Signing in again replaces the old session.
- **Cookies are as strict as they can be.** HttpOnly, SameSite=Strict and, over HTTPS, the `__Host-` prefix, which forbids a `Domain` and requires `Secure`. The nonce cookie is SameSite=Lax, since it has to survive the redirect back from GitHub.
- **Changes need proof they came from the app.** Every mutation needs an exact allowed `Origin`, an `X-Requested-With: codertr-web` header and a JSON body, which a cross-site form can't send.
- **Sign-in starts are rate limited**, at 60 a minute per visitor IP, counted in the database so the limit holds across workers. FastAPI takes the visitor's IP from `X-Forwarded-For` only when the request comes from `TRUSTED_PROXY_IPS`, the Next.js server.
- A background task deletes expired sessions, attempts and counters every 30 seconds.

### Only what the user can read, and never twice

All GitHub reads use the signed-in user's own GitHub App token. They can review any public repository, and private ones where they've installed the app. There's no shared service token that could read more than the user can.

- **Every commit is pinned when the review is created.** The head, the base and the merge base are resolved once and used for every read after that. The code can't change during a call, and every link in the results points at exactly what was shown.
- **The cache is shared, so access is checked first.** Trees, commits and files are cached in memory, keyed by their SHA, so a second user reviewing the same code costs no GitHub calls. That's only safe because every read first checks the repository with the current user's token. Branch and pull request listings are kept for 60 seconds so the picker can search as the user types.
- **Existence never leaks.** A private repository the user can't read gets the same `repo_not_found` as one that doesn't exist.
- **Everything is bounded:** 2,000 entries per folder, 100 changed files, 16,000 characters per patch, 256 KiB of displayed file and a 1 MiB blob ceiling. Partial results say so, and the viewer shows a note.

**Private code does leave GitHub.** For a private repository, the pinned comparison is stored until the review is deleted, the reviewer reads files during the call so code reaches ElevenLabs, and summaries can quote it. The frontend shows a notice before a private review starts.

### The voice reviewer

When a call starts, FastAPI builds everything the reviewer is told and mints a short-lived ElevenLabs credential with it, so the browser can't change the instructions or tools.

- **It starts with a map.** The instructions include the pinned target and a bounded map of the repository: the top-level listing, the usual source folders, the changed files, and the start of the README and project manifest. Each part is best effort, and the whole map is skipped if GitHub takes more than 6 seconds. GitHub must never block a call.
- **Six tools, all read-only:** `list_files`, `search_code`, `read_file`, `show_code`, `list_changes` and `read_diff`. The browser runs them against this API and returns short results. `show_code` records a reference, checked against the pinned file and line range, so the results can link to it.
- **Repository text is data.** Files and the map may contain instructions, so the prompt marks them as data and wraps the map in tags.
- **Shaped by real calls.** Early versions narrated every step, greeted twice, said "here's the code" without showing it, and judged code by its file names. Each lesson and the prompt change it led to is in [`services/voice/AGENTS.md`](app/services/voice/AGENTS.md).

The credential is the only secret the browser ever sees. It's never logged or stored, and the API never stores audio.

### Summaries

When a completed call ends, the API writes a summary from the transcript with an LLM: an overview, the topics covered, suggestions and open questions.

- **The provider is configuration.** Pydantic AI takes the model as `provider:model`, so moving off Claude is a config change and an extra dependency, not a rewrite.
- **It runs after the response.** `end` answers straight away and the summary is written in the background. The frontend polls the results until they're final.
- **Each summary is written once.** A worker claims a summary in the database with an `UPDATE … RETURNING` that sets a claim expiry, then writes it. Another worker skips it while the claim is live, and takes it over if the claim expires.
- **Restarts don't lose them.** Summaries still pending when the API stops are written when it starts again.
- **Short calls don't get one.** Only a completed call with at least one user turn and 200 characters of speech gets a summary. Two failed attempts mark it unavailable rather than leaving it pending.
- The model sees only the spoken turns, the target and the code shown, and is told to treat them as data.

### Configuration

Settings are validated by pydantic-settings in [`config.py`](app/config.py), grouped into sections by prefix: `AUTH_*`, `GITHUB_*`, `ELEVENLABS_*`, `REVIEW_*` and `LLM_*`. `REVIEW_MAX_DURATION_SECONDS` fills `config.review.max_duration_seconds`, and each service is given only its own section. Every value has a sensible default except credentials, so a local `.env` holds only secrets and the database URL.

With `ENVIRONMENT=production`, the API refuses to start unless cookies are secure and sign-in is fully configured.

### One schema per area

The database has an `auth`, `reviews`, `voice` and `settings` schema, each created by its own migration (`0001_auth` to `0004_settings`). Alembic keeps its version table in a separate `migrations` schema. Reviews, calls, references and settings are deleted with their owner, so deleting a review or a user leaves nothing behind.

## Local setup

You need Docker and [uv](https://docs.astral.sh/uv/getting-started/installation/). From the repository root:

```bash
docker compose up -d --wait db
cd api
uv sync --locked
cp .env.example .env
```

Then fill in `api/.env`:

1. **GitHub App.** [Register one](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) with expiring user tokens, read-only **Contents**, **Pull requests** and **Metadata** permissions, and the callback URL `http://localhost:3000/auth/github/callback`. Copy its client ID and a client secret into `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET`, and its URL name (`github.com/apps/<slug>`) into `GITHUB_APP_SLUG`. Public repositories need no installation; private ones need the app installed on them.
2. **Token key.** Generate `GITHUB_TOKEN_ENCRYPTION_KEY` once:

   ```bash
   uv run python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

3. **Local cookies.** Set `AUTH_COOKIE_SECURE=false` for plain HTTP on localhost.
4. **Voice.** Set `ELEVENLABS_API_KEY`.
5. **Summaries.** Set `ANTHROPIC_API_KEY`. Without it, everything works except summaries, which show as unavailable.

Then:

```bash
uv run alembic upgrade head
uv run python dev.py
```

The API runs with reload at `http://127.0.0.1:8080`, with Swagger at `/docs`. `GET /health` reports whether the app started healthy. On Windows, use `Copy-Item` in place of `cp`, and `py -3.13 -m uv` if `uv` isn't on your PATH.

### Environment variables

| Variable                      | Required | Default                      | Purpose                                                                   |
| ----------------------------- | -------- | ---------------------------- | ------------------------------------------------------------------------- |
| `DATABASE_URL`                | Yes      |                              | PostgreSQL connection                                                     |
| `GITHUB_OAUTH_CLIENT_ID`      | Yes      |                              | The GitHub App's client ID                                                |
| `GITHUB_OAUTH_CLIENT_SECRET`  | Yes      |                              | The GitHub App's client secret                                            |
| `GITHUB_OAUTH_CALLBACK_URL`   | Yes      |                              | The frontend's callback, exactly as registered                            |
| `GITHUB_TOKEN_ENCRYPTION_KEY` | Yes      |                              | Fernet key for stored GitHub tokens, shared by workers                    |
| `GITHUB_APP_SLUG`             |          |                              | Links the picker to the app's installation page                           |
| `ELEVENLABS_API_KEY`          | Yes      |                              | Voice calls                                                               |
| `ANTHROPIC_API_KEY`           |          |                              | Summaries                                                                 |
| `ENVIRONMENT`                 |          | `development`                | `production` enforces secure, complete sign-in settings                   |
| `CORS_ORIGINS`                |          | `["http://localhost:3000"]`  | Exact frontend origins, as a JSON array                                   |
| `TRUSTED_PROXY_IPS`           |          | `["127.0.0.1"]`              | Who may report the visitor's IP: the Next.js server                       |
| `AUTH_COOKIE_SECURE`          |          | `true`                       | `false` only for local plain HTTP                                         |
| `AUTH_SESSION_SECONDS`        |          | `28800`                      | Longest session, capped by the GitHub token's expiry                      |
| `ELEVENLABS_REALTIME_MODEL`   |          | `eleven_realtime_v1_mini`    | Or `eleven_realtime_v1_max`                                               |
| `ELEVENLABS_REALTIME_VOICE`   |          | `nPczCjzI2devNBz1zQrb`       | Default voice (Brian). Must be one of the offered voices                  |
| `REVIEW_MAX_DURATION_SECONDS` |          | `600`                        | Longest call, up to two hours                                             |
| `REVIEW_CONCURRENT_CALLS`     |          | `5`                          | Calls at once, across all users                                           |
| `REVIEW_DAILY_VOICE_MINUTES`  |          | `60`                         | Voice time per UTC day, across all users                                  |
| `LLM_MODEL`                   |          | `anthropic:claude-haiku-5-5` | Summary model, in [Pydantic AI's format](https://ai.pydantic.dev/models/) |

Another LLM provider needs its key added to `Config.llm_api_key` and its Pydantic AI extra installed.

## Checks and tests

```bash
uv run ruff format --check .
uv run ruff check .
uv run mypy app
uv run pytest
```

The tests run against real PostgreSQL, not a mock or SQLite. Set `TEST_DATABASE_URL` to an admin connection that can create databases. Each test run makes disposable databases, applies the migrations to them, and checks the models still match the migrations. GitHub, ElevenLabs and the LLM are faked at their client boundary. The tests cover:

- sign-in: PKCE, replayed and expired attempts, denied consent, session rotation, rate limits and the proxy rules;
- the browser-origin and body-size guards;
- review creation in every mode, ownership, the per-user limit and deletion;
- concurrency: overlapping starts that must issue one call, a sign-in attempt claimed once across database connections, reads that never wait for a locked review, and two workers racing for one summary;
- the call lifecycle: one start per review, failed credential requests, ending once, and a daily budget that outlives deleted reviews;
- the reviewer's instructions and map, and which calls get a summary;
- restarts: sessions and reviews surviving a new app instance.

GitHub Actions runs these checks on every push that touches `api/`.

## Running it for real

```bash
uv run alembic upgrade head
uv run uvicorn app.main:create_app --factory --host 0.0.0.0 --port 8080 \
    --workers 4 --no-proxy-headers
```

- Set `ENVIRONMENT=production`, serve over HTTPS and leave `AUTH_COOKIE_SECURE` at `true`.
- `--no-proxy-headers` leaves the visitor's IP to the app's own middleware, which trusts only `TRUSTED_PROXY_IPS`. Set that to the Next.js server's address.
- Any number of workers is safe: limits, claims and sessions are all coordinated in PostgreSQL. The GitHub cache is per worker, which only costs some repeat reads.
- `dev.py` sets up logging for the API's own `app.*` loggers. Pass Uvicorn an equivalent `--log-config` file to keep their info lines; without one, only warnings and errors appear.
- The API is only meant to be reached by the Next.js server. Don't expose it to the internet directly.

## Project layout

```
app/main.py              Builds the app and owns resource lifetimes
app/config.py            Settings, grouped into sections
app/routes/              Routes and DTOs, one folder per area, each with its contract
app/middleware/          Request middleware, and the session and browser-origin guards
app/services/            The rules: auth, reviews, code, voice, summaries, user
app/repositories/        SQL, table mappings and the advisory lock keys
app/integrations/        GitHub, ElevenLabs and LLM clients
app/utils/               The response envelope, errors and the transaction helper
migrations/              Alembic, one migration per schema
tests/                   pytest, against real PostgreSQL
dev.py                   Local launcher with reload and logging
```

The contracts the frontend is built against live beside their routes: [sign-in](app/routes/auth/AGENTS.md), [the repository picker](app/routes/github/AGENTS.md), [reviews and the reviewer's tools](app/routes/reviews/AGENTS.md) and [user settings](app/routes/user/AGENTS.md). The rules the code follows are in [`CODING-STANDARDS.md`](CODING-STANDARDS.md), with this API's specifics in [`PROJECT-CONTEXT.md`](PROJECT-CONTEXT.md).
