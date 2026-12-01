# Shared project context

The current state of CodeRTR, shared between the API and web agents. Keep it to what is true now. History belongs in git commits, and API contracts live in the `AGENTS.md` beside the routes that implement them.

CodeRTR is a hands-free review tool for GitHub repositories, branches and pull requests: any public repository, and private ones the user can read through the GitHub App. FastAPI owns auth, access control, GitHub reads and review storage. Next.js owns the browser experience, including audio and the review tools.

## Catching up

1. Read this file.
2. Run `git log --oneline -20` to see what changed recently, and `git show <commit>` for detail.
3. Read the contract for the area you are touching:
   - [GitHub sign-in contract](api/app/routes/auth/AGENTS.md)
   - [Repository picker contract](api/app/routes/github/AGENTS.md)
   - [Review API contract and Realtime tools](api/app/routes/reviews/AGENTS.md)

## Local workspace

- Open `codertr.code-workspace` from the repository root. It has separate repository, API and web roots.
- Start PostgreSQL with `docker compose up -d --wait db`. The Compose project is `codertr` and the volume is `codertr_db-data`.
- Run migrations from `api/` with `uv run alembic upgrade head`. Use `py -3.13 -m uv` if uv is missing from PATH on Windows. The migrations are `0001_auth`, `0002_reviews` and `0003_voice`, with Alembic's version table in a `migrations` schema. They were rewritten on 1 December 2026, so reset a database migrated before then with `docker compose down -v` and `docker compose up -d --wait db`.
- Run `uv run python dev.py` from `api/` (port 8080) and `pnpm dev` from `web/` (port 3000). Browse through `http://localhost:3000` so the origin matches the backend configuration.

## Status

| Area                          | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub sign-in                | Implemented on both sides. One real browser sign-in confirmed. Two-account isolation not yet checked.                                                                                                                                                                                                                                                                                                                                                                       |
| Review create, list and reads | Implemented in the API. The web has the review list, three-mode creation with a local microphone check and a basic detail page.                                                                                                                                                                                                                                                                                                                                             |
| Realtime credentials          | Implemented in the API, returning the minted `realtime.session`. Live issuance passed. The browser call is built but not yet tried live.                                                                                                                                                                                                                                                                                                                                    |
| Code and diff viewer          | Implemented on `/reviews/[id]`: file tree, changed files, tabs, Shiki highlighting, highlight and selection. Not yet tried against a live review.                                                                                                                                                                                                                                                                                                                           |
| Realtime room and results     | The room is built on `/reviews/[id]` (call controls, tiles, captions, layouts, the call through `@openai/agents-realtime` and `wavtools`). `start` now returns `realtime.session` for the client to resend unchanged. `/reviews/[id]/results` shows the summary, code discussed and transcript, polling until final. Neither is tried live yet.                                                                                                                             |
| Private repositories          | Implemented in the API: access through the GitHub App, the `/github` picker endpoints with search over every branch and open pull request, and `/github/resolve` for pasted links. The GitHub App still needs read-only Contents, Pull requests and Metadata permissions, and `GITHUB_APP_SLUG` set. The web picker is built on `/reviews/new` with the private code notice; search and link checking are not wired up yet, and it is not tried against real installations. |
| Review retention              | Reviews never expire. `DELETE /reviews/{id}` is implemented in the API; the web has no delete button yet.                                                                                                                                                                                                                                                                                                                                                                   |

The stock shadcn components will be restyled later.

## Next work

1. **Web: try a live call and the results page.** `start` now returns `realtime.session`. Check that the reviewer gets FastAPI's instructions and tools, that the client sends `audio.input.transcription: {language: "en"}` rather than the SDK's `gpt-4o-mini-transcribe` default, and that the user's speech reaches the transcript. Report anything the API must change under "API handoffs from the web".
2. **Both: run end to end.** Review one public repository, one private repository and one pull request or branch. Verify tool calls, viewer sync, finalisation, transcript and summary links at the pinned revisions. Check that two GitHub accounts see only their own reviews.
3. Expose the resolved branch names as `head_ref` and `base_ref` next to the pinned SHAs.
4. After the basic call works, add transcript autosave. Save bounded JSONB drafts every 10–15 seconds when there are new completed turns, using an increasing revision per review to drop stale saves. Flush and finalise atomically, and reject saves after finalisation. Keep audio and provider credentials out of storage. Show interrupted results when a call drops before its summary.

## API handoffs from the web

The web app needs these API changes. Move each into the relevant contract when it is implemented, and remove it from here.

None open.

## Web handoffs from the API

- **Simpler review creation.** `POST /reviews` no longer takes an `Idempotency-Key` and has no creation rate limit: each request resolves the target on GitHub and creates a new review. Stop generating and sending the key, remove the handling of `idempotency_conflict`, `review_creating`, `review_creation_timed_out` and creation's `rate_limited`, and disable the submit button while a creation is pending so a double-click cannot create two reviews. GitHub errors (`github_rate_limited` and the others) are unchanged.
- **Thirty reviews per user, listed in pages.** `GET /reviews` takes `limit` (1–30, default 10) and `offset` (default 0), and returns `reviews` (newest first), `total` and `max_reviews` (30). Add pagination to the reviews list from `total`. At the limit, `POST /reviews` returns `review_limit_reached` (409). Show how many of the 30 are used, and when full, disable creating with a prompt to delete a review first. After deleting the last review on a page, step back a page.
- **Daily voice budget.** `start` can return `daily_budget_reached` (429, with `Retry-After` in seconds until UTC midnight) once today's ElevenLabs time across all users is used up. Show that voice reviews are used up until tomorrow; the review stays `ready`, so it can be started later. Never retry start automatically.

## Building the review room

The room's error handling follows the error table in the [review API contract](api/app/routes/reviews/AGENTS.md); the review page and creation form route `review_not_found`, `github_reauthorization_required`, `capacity_exceeded` and `daily_budget_reached`.

The order of calls for one review, all through Next.js:

1. `POST /reviews/{id}/start` once, only on a user action, never retried automatically. It returns `realtime.client_secret`, `realtime.websocket_url`, `realtime.model`, Unix-second `realtime.expires_at`, `realtime.session` and `max_duration_seconds`. Build the client's session from `realtime.session` unchanged, including `audio.input.transcription: {language: "en"}`; ElevenLabs takes no transcription model, so drop the SDK's `gpt-4o-mini-transcribe` default. Treat the secret as a credential: never log, store or send it anywhere but the provider.
2. Connect the browser to `websocket_url` with the secret before `realtime.expires_at`, then `POST /reviews/{id}/connected`. The review becomes `active`. After that deadline `connected` returns `connection_window_closed`.
3. Handle the Realtime tools from the contract, calling the read endpoints (`tree`, `file`, `search`, `changes`, `diff`). Return short sentences for tool errors instead of throwing. After `show_code` highlights lines, `POST /reviews/{id}/references`; a repeat of the same range is accepted and returns the same reference.
4. End the call within `max_duration_seconds`: request `submit_review_summary`, wait a bounded time, close the socket, then `POST /reviews/{id}/end` with `{outcome, transcript, summary}`. `end` is accepted once; a repeat returns the review unchanged.
5. Show `GET /reviews/{id}/results`. `summary_status` is `pending` until the call ends, then `available` or `unavailable`; `final` is true once the review is in a final state. `files_discussed` links to GitHub at the pinned commits.

If the tab never calls `end`, the review reads as `interrupted` about 30 seconds after the call's maximum duration, keeping the references already recorded.

## Known issues

- **Hand-copied web types.** They mirror the Pydantic models instead of being generated from OpenAPI.
- **No web CI.** Only `.github/workflows/api.yml` exists.
- **Production proxy headers.** Run the API with Uvicorn's `--no-proxy-headers` and set `TRUSTED_PROXY_IPS` to the Next.js server, or the sign-in rate limit can be fooled with a forged `X-Forwarded-For`.

## Maintaining this file

- Commit finished work with a message that says what changed and why. That replaces dated change notes here.
- Edit this file only when status, next work, a known issue or the local setup changes. Replace outdated text instead of adding to it.
- Change a contract `AGENTS.md` in the same commit as the code that changes the contract.
- Keep verification results in commit messages or CI, not here.
- Never record secrets, private configuration or transcripts.
