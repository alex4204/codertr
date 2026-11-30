# Shared project context

The current state of CodeRTR, shared between the API and web agents. Keep it to what is true now. History belongs in git commits, and API contracts live in the `AGENTS.md` beside the routes that implement them.

CodeRTR is a hands-free review tool for public GitHub repositories, branches and pull requests. FastAPI owns auth, access control, GitHub reads and review storage. Next.js owns the browser experience, including audio and the review tools.

## Catching up

1. Read this file.
2. Run `git log --oneline -20` to see what changed recently, and `git show <commit>` for detail.
3. Read the contract for the area you are touching:
   - [GitHub sign-in contract](api/app/routes/auth/AGENTS.md)
   - [Review API contract and Realtime tools](api/app/routes/reviews/AGENTS.md)

## Local workspace

- Open `codertr.code-workspace` from the repository root. It has separate repository, API and web roots.
- Start PostgreSQL with `docker compose up -d --wait db`. The Compose project is `codertr` and the volume is `codertr_db-data`.
- Run migrations from `api/` with `uv run alembic upgrade head`. Use `py -3.13 -m uv` if uv is missing from PATH on Windows. The migrations were rewritten as `0001_auth`, `0002_reviews` and `0003_voice`; a database migrated before that must be reset with `docker compose down -v` and `docker compose up -d --wait db`.
- Run `uv run python dev.py` from `api/` (port 8080) and `pnpm dev` from `web/` (port 3000). Browse through `http://localhost:3000` so the origin matches the backend configuration.

## Status

| Area                          | State                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| GitHub sign-in                | Implemented on both sides. One real browser sign-in confirmed. Two-account isolation not yet checked.                           |
| Review create, list and reads | Implemented in the API. The web has the review list, three-mode creation with a local microphone check and a basic detail page. |
| Realtime credentials          | Implemented in the API, and live issuance passed. No browser audio, tool callbacks or finalisation yet.                         |
| Code and diff viewer          | Not started.                                                                                                                    |
| Realtime room and results     | Not started on the web.                                                                                                         |
| Review retention              | Every review expires after two hours. Owner deletion is not implemented.                                                        |

The stock shadcn components will be restyled later.

## Next work

1. Verify that two GitHub accounts can sign in, create reviews and see only their own records.
2. Build the pinned code and diff viewer: file tabs, Shiki highlighting, line numbers, scroll-to and highlight ranges, and a partial-tree notice, in both themes.
3. Connect the Realtime room: microphone capture and playback, authenticated tool requests, selection context, viewer updates and transcript events. Poll results through Next.js and show the summary, transcript and links to the exact GitHub lines discussed. Cover tool text formatting, selection, services and Route Handlers in tests.
4. Run one public repo review and one PR or branch review end to end. Verify tool calls, viewer sync, finalisation, transcript and summary links at the pinned revisions.
5. Add owner-scoped review deletion and keep finished reviews until the owner deletes them. Expose the resolved branch names as `head_ref` and `base_ref` next to the pinned SHAs.
6. After the basic call works, add transcript autosave. Save bounded JSONB drafts every 10–15 seconds when there are new completed turns, using an increasing revision per review to drop stale saves. Flush and finalise atomically, and reject saves after finalisation. Keep audio and provider credentials out of storage. Show interrupted results when a call drops before its summary.

## Web handoffs from the API

The API side of these is done. The web app still needs to change. The [review API contract](api/app/routes/reviews/AGENTS.md) is authoritative.

- **Forward the visitor IP.** The sign-in start rate limit is per visitor IP. `apiFetch` must send the browser's address in `X-Forwarded-For`; until it does, every visitor shares the Next.js server's bucket of 60 starts a minute. FastAPI trusts the header only from `TRUSTED_PROXY_IPS` (default `127.0.0.1`).
- **Review states.** The states are `ready`, `connecting`, `active`, `completed`, `interrupted` and `failed`. Drop `ending`, `processing` and `expired` from `reviewStateSchema` and the state labels. `completed`, `interrupted` and `failed` are final.
- **Renamed error codes.** The web does not branch on these yet, so nothing breaks, but new screens must use the new names:
  - `session_expired` is now `review_expired` (410).
  - `session_already_started` is now `review_already_started` (409).
  - `invalid_session_state` is split into `review_not_started`, `review_ended` and `connection_window_closed` (all 409).
  - The reference limit is now `highlight_limit_reached` (409, permanent). `capacity_exceeded` (429, `Retry-After`) now only means the review store or the call slots are full.
  - The contract's error table says what the web app should do for each code.
- **Overlapping creation.** `POST /reviews` returns `review_creating` (409, `Retry-After: 1`) while another request with the same `Idempotency-Key` is still creating the review. Retry with the same key.
- **Stale comment.** `web/src/services/reviews/reviews.ts` still says `GET /reviews` is being added. It exists.

## Building the review room

The order of calls for one review, all through Next.js:

1. `POST /reviews/{id}/start` once, only on a user action, never retried automatically. It returns `realtime.client_secret`, `realtime.websocket_url`, `realtime.model`, Unix-second `realtime.expires_at` and `max_duration_seconds`. Treat the secret as a credential: never log, store or send it anywhere but the provider.
2. Connect the browser to `websocket_url` with the secret before `realtime.expires_at`, then `POST /reviews/{id}/connected`. The review becomes `active`. After that deadline `connected` returns `connection_window_closed`.
3. Handle the Realtime tools from the contract, calling the read endpoints (`tree`, `file`, `search`, `changes`, `diff`). Return short sentences for tool errors instead of throwing. After `show_code` highlights lines, `POST /reviews/{id}/references`; a repeat of the same range is accepted and returns the same reference.
4. End the call within `max_duration_seconds`: request `submit_review_summary`, wait a bounded time, close the socket, then `POST /reviews/{id}/end` with `{outcome, transcript, summary}`. `end` is accepted once; a repeat returns the review unchanged.
5. Show `GET /reviews/{id}/results`. `summary_status` is `pending` until the call ends, then `available` or `unavailable`; `final` is true once the review is in a final state. `files_discussed` links to GitHub at the pinned commits.

If the tab never calls `end`, the review reads as `interrupted` about 30 seconds after the call's maximum duration, keeping the references already recorded.

## Known issues

- **Cookie relay crash risk.** The web `apiFetch` relays `Set-Cookie` on every call, including Server Component reads, where Next.js forbids setting cookies. The API sets no cookies on reads today, so it cannot fire yet.
- **Hand-copied web types.** They mirror the Pydantic models instead of being generated from OpenAPI.
- **No web CI.** Only `.github/workflows/api.yml` exists.
- **Production proxy headers.** Run the API with Uvicorn's `--no-proxy-headers` and set `TRUSTED_PROXY_IPS` to the Next.js server, or the sign-in rate limit can be fooled with a forged `X-Forwarded-For`.

## Maintaining this file

- Commit finished work with a message that says what changed and why. That replaces dated change notes here.
- Edit this file only when status, next work, a known issue or the local setup changes. Replace outdated text instead of adding to it.
- Change a contract `AGENTS.md` in the same commit as the code that changes the contract.
- Keep verification results in commit messages or CI, not here.
- Never record secrets, private configuration or transcripts.
