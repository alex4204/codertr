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

| Area                          | State                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub sign-in                | Implemented on both sides. One real browser sign-in confirmed. Two-account isolation not yet checked.                                                                                                                                                                                                                                                                                                                                                    |
| Review create, list and reads | Implemented in the API. The web has the paged review list, three-mode creation with a local microphone check and a basic detail page.                                                                                                                                                                                                                                                                                                                    |
| Realtime credentials          | Implemented in the API, returning the minted `realtime.session`. Live issuance passed. The browser call is built but not yet tried live.                                                                                                                                                                                                                                                                                                                 |
| Code and diff viewer          | Implemented on `/reviews/[id]`: file tree, changed files, tabs, Shiki highlighting, highlight and selection. Not yet tried against a live review.                                                                                                                                                                                                                                                                                                        |
| Realtime room and results     | The room is built on `/reviews/[id]` (call controls, tiles, captions, layouts, the call through `@openai/agents-realtime` and `wavtools`). `start` now returns `realtime.session` for the client to resend unchanged. `/reviews/[id]/results` shows the summary, code discussed and transcript, polling until final. Neither is tried live yet.                                                                                                          |
| Private repositories          | Implemented in the API: access through the GitHub App, the `/github` picker endpoints with search over every branch and open pull request, and `/github/resolve` for pasted links. The GitHub App still needs read-only Contents, Pull requests and Metadata permissions, and `GITHUB_APP_SLUG` set. The web picker on `/reviews/new` has the private code notice, dropdown search and pasted-link checking; it is not tried against real installations. |
| Review retention              | Reviews never expire. Each user keeps at most 30. The web deletes from the room and results pages, pages the list (10, 20 or 30 a page), shows how many are used and blocks creating when full.                                                                                                                                                                                                                                                          |

The stock shadcn components will be restyled later.

## Next work

1. **Web: try a live call and the results page.** `start` now returns `realtime.session`. Check that the reviewer gets FastAPI's instructions and tools, that the client sends `audio.input.transcription: {language: "en"}` rather than the SDK's `gpt-4o-mini-transcribe` default, and that the user's speech reaches the transcript. Report anything the API must change under "API handoffs from the web".
2. **Both: run end to end.** Review one public repository, one private repository and one pull request or branch. Verify tool calls, viewer sync, finalisation, transcript and summary links at the pinned revisions. Check that two GitHub accounts see only their own reviews.
3. Expose the resolved branch names as `head_ref` and `base_ref` next to the pinned SHAs.
4. After the basic call works, add transcript autosave. Save bounded JSONB drafts every 10–15 seconds when there are new completed turns, using an increasing revision per review to drop stale saves. Flush and finalise atomically, and reject saves after finalisation. Keep audio and provider credentials out of storage. Show interrupted results when a call drops before its summary.

## API handoffs from the web

The web app needs these API changes. Move each into the relevant contract when it is implemented, and remove it from here.

- **Python ignore rules in `api/.gitignore`.** `codertr.code-workspace` opens `api/` as its own folder, and VS Code search only reads `.gitignore` files inside that folder, so `.venv/`, `__pycache__/` and the tool caches show up in search there. Move the Python section of the root `.gitignore` (`__pycache__/`, `*.py[cod]`, `.venv/`, `.pytest_cache/`, `.ruff_cache/`, `.mypy_cache/`, `*.egg-info/`, `.coverage`, `htmlcov/`, `dist/`, `build/`) into `api/.gitignore`, keeping `.mypy_cache/` at the root too since one is created there. `web/.gitignore` already does this for the web app.
- **Show code without being asked.** In use, the reviewer often talks about a file or a change without calling `show_code`, so the user has to ask to see it. The browser opens and highlights whatever `show_code` sends; the gap is in `services/voice/voice_prompt.py`. The only rule is "Use show_code when discussing specific lines", in the middle of the instructions and limited to specific lines, and no tool description says reading shows the user nothing.
  - Make showing a firm rule near the top of `ROLE`, for example: "The user is watching a code viewer. Before you describe any code (a function, a block, a change or a whole file), call show_code for the lines you mean, then talk. Do it every time without being asked. When you move to other code, show it again."
  - `read_file` and `read_diff` descriptions: "Reads code for you only; the user sees nothing. Call show_code before discussing what you read."
  - `show_code` description: "Show the user the lines you are about to discuss. Call this before describing code."
  - Keep the existing side rule for changes: head side for added or changed lines, before side for removed code.

## Web handoffs from the API

- **Content-Security-Policy.** Pages show untrusted repository code, pull request titles and transcripts, so add a CSP before the site goes public. It limits what injected script could load or contact if escaping ever fails. Set it per request in `src/proxy.ts` with a fresh nonce, following the Next.js CSP guide, so Next.js's own inline scripts carry the nonce. Roughly:
  - `default-src 'self'`
  - `script-src 'self' 'nonce-<n>' 'strict-dynamic'`, plus `'unsafe-eval'` in development only, which React needs there
  - `style-src 'self' 'unsafe-inline'`, unless every inline style can carry the nonce
  - `img-src 'self' data: blob:`
  - `media-src 'self' https://storage.googleapis.com`, for the voice previews
  - `connect-src 'self' wss://api.elevenlabs.io`, for the call WebSocket, whose URL comes from `realtime.websocket_url`
  - `font-src 'self'`
  - `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'` and `object-src 'none'`

  Check a full call, the voice previews, the code viewer and sign-in with it enforced, and watch the browser console for blocked requests. Add any host it reports, rather than loosening the whole policy. The API needs no CSP of its own, since browsers only reach it through the Next.js server.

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
