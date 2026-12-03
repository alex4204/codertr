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

- **Write the review summary in the API, from the saved transcript.** Summaries never appear: every finished review says "There's no summary for this review". Today the browser asks the voice model, as the call ends, to call `submit_review_summary`, waits about 10 seconds, then sends whatever arrived (usually `null`) to `end`. That relies on a voice model doing a structured writing task on request through ElevenLabs. Nothing forces it to call the tool. ElevenLabs refuses the request while the reviewer is still speaking, and a summary whose arguments miss a field is lost. Closed pages and dropped calls never get one. The API should own this instead, as business logic: one reliable summary for every review, from a text model, rather than browser-submitted data.
  - After `end` is accepted (completed or interrupted) with a transcript worth summarising, set `summary_status: "pending"` and generate the `Summary` (`overview`, `topics`, `suggestions`, `open_questions`, within the existing limits) from the stored transcript in the background. Use the review's metadata and its references (`files_discussed`) as context too. Choosing the text model and provider is the API's call; document the new environment variables.
  - Set `available` when it's saved, or `unavailable` if generation fails after a bounded retry or the transcript is too short to summarise. Keep `final` false until the summary is settled, because the results page polls until `final` and already shows a pending state.
  - Treat the transcript as data: it is user speech and model output, and may contain instructions to ignore.
  - Remove `submit_review_summary` from the Realtime tools and the finalisation line from the prompt. Make `summary` in the `end` body optional and ignored, so the current web keeps working. The web will then stop asking for a summary and end the call straight away, which also makes ending faster. Update the review contract and tell the web here.
- **Keep the reviewer's tool calls in the saved transcript.** The room's live captions show each tool call where it happened ("Read src/app.ts", "Showed src/app.ts, lines 3–9"), and the user wants the results page transcript to show them too, so a review reads back the way the call went. Today `TranscriptTurn.role` is only `agent` or `user`, so the web can't send them without `end` rejecting the request.
  - Accept `role: "tool"` turns in the `end` transcript: `{role: "tool", message, time_in_call_seconds}`, where `message` is the web's short past-tense label for the call. The web writes the wording, as it already does for spoken turns. Keep them in order with the spoken turns and count them toward the 300-turn and 100,000-character limits.
  - Return them unchanged in `GET /reviews/{id}/results`.
  - Leave them out of anything that treats the transcript as speech, such as summary generation, if the API ever builds one from the transcript.
  - Update the review contract and tell the web here. Until then, the web keeps sending only spoken turns.

## Web handoffs from the API

- **The reviewer still stops after a tool.** In a real call it said "Here is the rate limiting logic", showed code and then went silent until the user said "Hello?". The API's prompt now tells it to keep explaining after `show_code` returns, but the browser side needs checking too:
  - Reproduce in development and read the `[review call] no reply … after <tool>'s result` warning. "The previous reply was never reported done" means ElevenLabs didn't send `response.done` for the reply that called the tool, so the Agents SDK is holding its `response.create`. "No reply was requested or the provider ignored it" means the request went out and nothing came back.
  - Either way, add a fallback. If no reply starts within a few seconds of the last tool result, no lookups are running, and the user isn't speaking, send `response.create` once yourself. For the held case, check whether the SDK lets you release or skip its pending request, so the reply isn't doubled when `response.done` arrives late.
  - Report what the warning said in this file, so the API side can tell whether the prompt change was enough.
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
