# CodeRTR

Talk through a GitHub repository, branch or pull request with a voice reviewer. Pick what to review, press start, and ask questions out loud. The reviewer reads the code as you talk, opens files in a code viewer beside the call and highlights the exact lines it means. When the call ends you get a written summary, the transcript and links to every piece of code that was shown, pinned to the commit you reviewed.

It works with any public repository, and with private ones the user can read through the GitHub App. It never writes to GitHub.

CodeRTR is a proof of concept, built to be run locally rather than hosted. It's written the way a production app would be, though: every limit holds across workers, credentials never reach the browser, and repository content is treated as hostile throughout. This README covers the whole system. The [backend](api/README.md) and [frontend](web/README.md) READMEs go into each half in depth.

## Stack

| Area     | Choice                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| Backend  | Python 3.12, FastAPI, Pydantic, SQLAlchemy 2 (async) with asyncpg, Alembic                                     |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn components built on React Aria, Zod      |
| Voice    | ElevenLabs Realtime, through `@openai/agents-realtime` in the browser                                          |
| Writing  | Pydantic AI, with Claude Haiku by default, for the summary after each call                                     |
| Code     | The GitHub REST API through a GitHub App, Shiki for highlighting                                               |
| Data     | PostgreSQL 17                                                                                                  |
| Tooling  | uv, Ruff, mypy (strict), pytest, pnpm, ESLint, Prettier, Vitest, Docker Compose, GitHub Actions for API checks |

## How it works

**The pieces.** The browser only ever talks to Next.js and, during a call, to ElevenLabs. Next.js is a backend for the frontend: its server forwards the session cookie to FastAPI, which owns every rule, every credential and every call to GitHub.

```mermaid
flowchart LR
    browser(["Browser"])

    subgraph web["Next.js"]
        pages["Pages and<br/>server actions"]
        relay["Review route<br/>handler"]
    end

    subgraph api["FastAPI"]
        routes["Routes and guards"]
        services["Services"]
    end

    db[("PostgreSQL")]
    github["GitHub"]
    llm["LLM<br/>Claude Haiku"]
    eleven["ElevenLabs<br/>Realtime"]

    browser -->|"session cookie"| pages
    browser -->|"code reads, tool calls"| relay
    pages --> routes
    relay --> routes
    routes --> services
    services <--> db
    services -->|"user's own token"| github
    services -->|"summary"| llm
    services -->|"short-lived credential"| eleven
    browser <-->|"audio over WebSocket"| eleven
```

**One review.** FastAPI pins every commit when a review is created, so the code never changes underneath a call or its results. The audio goes straight from the browser to ElevenLabs. When the reviewer wants to read code, the browser runs the tool against FastAPI and hands back the result.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Next.js
    participant A as FastAPI
    participant G as GitHub
    participant E as ElevenLabs

    B->>N: Review this pull request
    N->>A: POST /reviews
    A->>G: Resolve and pin every commit
    A-->>B: Review, ready
    B->>N: Start (on a press, never retried)
    N->>A: POST /reviews/{id}/start
    Note over A: Reserve a call slot and<br/>the daily voice budget
    A->>G: Read a map of the repository
    A->>E: Mint a credential with the<br/>instructions, tools and voice
    A-->>B: Credential and session
    B<<->>E: The call
    E->>B: read_file, show_code, read_diff…
    B->>A: Read the pinned code (through Next.js)
    A-->>B: File, diff or search results
    B-->>E: Short results
    B->>A: POST /reviews/{id}/end with the transcript
    A-->>B: Review, completed
    Note over A: Write the summary<br/>in the background
    B->>A: Poll results until final
```

## What's worth a look

The [backend README](api/README.md#decisions-and-why) explains each of these in full.

- **Limits that hold under load.** Concurrent calls, the daily voice budget and each user's review count are all checked and changed inside one PostgreSQL transaction, under an advisory lock, so two requests arriving together can't both slip through. That holds across any number of API workers. The budget is charged for the full call up front and refunded when the call ends, so a crashed tab can't spend time it never paid for.
- **Sign-in done properly.** GitHub App OAuth with PKCE, a single-use state and a nonce cookie that ties the callback to the browser that started it. Sessions are opaque, stored only as hashes, and expire no later than the GitHub token behind them. GitHub tokens are encrypted at rest.
- **Repository content is hostile.** Every file, path, diff and search result is bounded, and the reviewer's prompt marks it all as data. The GitHub cache is shared between users, so every read checks the repository with that user's own token first. Errors never say whether a private repository exists.
- **Credentials stay on the server.** The browser gets a single short-lived ElevenLabs credential per review, and nothing else. GitHub and provider keys never leave FastAPI.
- **The reviewer is shaped by real calls.** The prompt and tools were rewritten after watching how the model actually behaved. Those lessons are written down in [`services/voice/AGENTS.md`](api/app/services/voice/AGENTS.md).
- **Summaries survive restarts.** A summary is claimed in the database before it's written, so two workers never write the same one, and summaries left pending by a stopped server are written when it starts again.

## Running locally

You need Docker, [uv](https://docs.astral.sh/uv/getting-started/installation/), Node.js 22+ and pnpm, plus a GitHub App, an ElevenLabs API key and an Anthropic API key. The [backend README](api/README.md#local-setup) explains how to set up each one.

```bash
docker compose up -d --wait db           # PostgreSQL 17 on localhost:5432

cd api
uv sync --locked
cp .env.example .env                     # then fill in the GitHub, ElevenLabs and Anthropic values
uv run alembic upgrade head
uv run python dev.py                     # http://127.0.0.1:8080, Swagger at /docs

cd ../web                                # in a second terminal
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev                                 # http://localhost:3000
```

Browse to `http://localhost:3000`, not `127.0.0.1`: the API checks the origin of every change against `CORS_ORIGINS`.

On Windows, PowerShell uses `Copy-Item` in place of `cp`. The repository also has a VS Code workspace, `codertr.code-workspace`, with separate roots for the repository, the API and the web app, each set up with its own interpreter and tools.

| Command                          | Run from | Does                                  |
| -------------------------------- | -------- | ------------------------------------- |
| `docker compose up -d --wait db` | root     | Starts PostgreSQL                     |
| `docker compose down -v`         | root     | Stops PostgreSQL and deletes its data |
| `uv run python dev.py`           | `api/`   | API with reload on port 8080          |
| `uv run pytest`                  | `api/`   | API tests, against real PostgreSQL    |
| `pnpm dev`                       | `web/`   | Frontend on port 3000                 |
| `pnpm test`                      | `web/`   | Frontend tests                        |

## Running it for real

Nothing here is deployed, but nothing assumes it won't be. Before putting it on the internet:

- Run the API with `ENVIRONMENT=production`. It then refuses to start without secure cookies, a database and complete GitHub settings.
- Serve both halves over HTTPS, which switches the cookies to their `__Host-` names.
- Run Uvicorn with `--no-proxy-headers` and set `TRUSTED_PROXY_IPS` to the Next.js server, so only Next.js can report a visitor's IP.
- Set `CORS_ORIGINS` and `APP_ORIGIN` to the real frontend origin, and register the matching callback URL on the GitHub App.
- Keep the frontend's Content-Security-Policy in step with what the pages load. Pages show untrusted code and transcripts, so it's the second line of defence if escaping ever fails. It allows the call's WebSocket only to `wss://api.elevenlabs.io`.
- Decide who can use it. Any GitHub account can sign in, and every call spends ElevenLabs and Anthropic credit. The daily voice budget caps the total, but one person could use all of it.

The [backend](api/README.md#running-it-for-real) and [frontend](web/README.md#running-it-for-real) READMEs have the commands.

## Project layout

```
api/                    FastAPI backend: routes, services, repositories, integrations
api/app/routes/*/       Each API area, with its contract in an AGENTS.md beside it
api/migrations/         One PostgreSQL schema per area: auth, reviews, voice, settings
api/tests/              pytest, against real PostgreSQL, with GitHub and ElevenLabs mocked
web/                    Next.js frontend
web/src/app/            Pages, server actions and the route handlers the browser calls
web/src/components/     The review room, code viewer, results and shadcn primitives
web/src/lib/utils/      The call, tools, viewer and review helpers, grouped by area
web/src/services/       Server-only FastAPI access
docker-compose.yml      Local PostgreSQL
```

The API contracts live beside the code that implements them: [sign-in](api/app/routes/auth/AGENTS.md), [the repository picker](api/app/routes/github/AGENTS.md), [reviews and the reviewer's tools](api/app/routes/reviews/AGENTS.md) and [user settings](api/app/routes/user/AGENTS.md).

## Status

The full flow works locally: sign in, create a review, talk it through and read the results. Real calls have shaped the reviewer's prompt. Still to be checked end to end: private repositories against real GitHub App installations, and two accounts side by side.

## How it's built

AI coding agents, mainly Claude Code, were used extensively throughout development. The architecture, the technical decisions and the review of every change are Alex's. The repository includes what keeps that workflow consistent:

- [`AGENTS.md`](AGENTS.md): the rules every change follows, read first by any agent.
- `CODING-STANDARDS.md` and `PROJECT-CONTEXT.md` in [`api/`](api/) and [`web/`](web/): each project's reusable rules and its specifics.
- The contract `AGENTS.md` files beside the routes: the API is specified once, and both halves are built against it.
- [`AGENTS-CONTEXT-SHARE.md`](AGENTS-CONTEXT-SHARE.md): the current state and the handoffs between agents working on the backend and the frontend.

## Licence

Released under the [MIT Licence](LICENSE).
