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

| Area                          | State                                                                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub sign-in                | Implemented on both sides. One real browser sign-in confirmed. Two-account isolation not yet checked.                                                                                                                                       |
| Review create, list and reads | Implemented in the API. The web has the review list, three-mode creation with a local microphone check and a basic detail page.                                                                                                             |
| Realtime credentials          | Implemented in the API, and live issuance passed. No browser audio, tool callbacks or finalisation yet.                                                                                                                                     |
| Code and diff viewer          | Implemented on `/reviews/[id]`: file tree, changed files, tabs, Shiki highlighting, highlight and selection. Not yet tried against a live review.                                                                                           |
| Realtime room and results     | The room is built on `/reviews/[id]` (call controls, tiles, captions, layouts, the call through `@openai/agents-realtime` and `wavtools`). It can't connect until `start` returns `realtime.session` (see below). The results page is next. |
| Review retention              | Every review expires after two hours. Owner deletion is not implemented.                                                                                                                                                                    |

The stock shadcn components will be restyled later.

## Next work

1. Verify that two GitHub accounts can sign in, create reviews and see only their own records.
2. Build `/reviews/[id]/results`: poll results through Next.js until final, and show the summary, transcript and links to the exact GitHub lines discussed.
3. Run one public repo review and one PR or branch review end to end. Verify tool calls, viewer sync, finalisation, transcript and summary links at the pinned revisions.
4. Add owner-scoped review deletion and keep finished reviews until the owner deletes them. Expose the resolved branch names as `head_ref` and `base_ref` next to the pinned SHAs.
5. After the basic call works, add transcript autosave. Save bounded JSONB drafts every 10–15 seconds when there are new completed turns, using an increasing revision per review to drop stale saves. Flush and finalise atomically, and reject saves after finalisation. Keep audio and provider credentials out of storage. Show interrupted results when a call drops before its summary.

## API handoffs from the web

The web app needs these API changes. Move each into the [review API contract](api/app/routes/reviews/AGENTS.md) when it is implemented, and remove it from here.

- **Return the Realtime session settings from `start`.** The browser connects with ElevenLabs' recommended client, `@openai/agents-realtime` over its WebSocket transport. On connect it always sends `session.update` with its own instructions, tools, turn detection, transcription and voice, built from the browser-side agent and SDK defaults (`gpt-4o-mini-transcribe`, default `semantic_vad`). That replaces the session FastAPI minted, so without these settings the reviewer would have no instructions or tools. Add `realtime.session` to the `POST /reviews/{id}/start` response: the same session object sent to `create_client_secret`, in the provider's snake_case wire shape, with `instructions`, `tools` (`[{type: "function", name, description, parameters}]` with JSON Schema parameters), `output_modalities` and `audio` (`input.format`, `input.turn_detection`, `input.transcription`, `output.format`, `output.voice`). The browser turns it into the SDK's agent and session config, so the SDK repeats FastAPI's session instead of replacing it. FastAPI still owns the prompt and tool definitions.
- **Transcribe the user's speech if ElevenLabs supports it.** The minted session sets no `audio.input.transcription`, so the transcript may only contain the reviewer's turns. If ElevenLabs supports input transcription, include a supported model in the session above; if it doesn't, say so here and the transcript will be the reviewer's side only.

## Building the review room

The room's error handling follows the error table in the [review API contract](api/app/routes/reviews/AGENTS.md); the review page and creation form already route `review_not_found`, `review_expired`, `github_reauthorization_required`, `idempotency_conflict`, `review_creating`, `capacity_exceeded` and `rate_limited`.

The order of calls for one review, all through Next.js:

1. `POST /reviews/{id}/start` once, only on a user action, never retried automatically. It returns `realtime.client_secret`, `realtime.websocket_url`, `realtime.model`, Unix-second `realtime.expires_at` and `max_duration_seconds`. Treat the secret as a credential: never log, store or send it anywhere but the provider.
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
