# Shared project context

The current state of CodeRTR, shared between the API and web agents. Keep it to what is true now. History belongs in git commits, and API contracts live in the `AGENTS.md` beside the routes that implement them.

CodeRTR is a hands-free review tool for GitHub repositories, branches and pull requests: any public repository, and private ones the user can read through the GitHub App. FastAPI owns auth, access control, GitHub reads and review storage. Next.js owns the browser experience, including audio and the review tools.

The repository is open source under MIT and is not hosted. Whoever runs it supplies their own GitHub App, ElevenLabs key and Anthropic key. There is no deployment pipeline, and CI covers only the API's checks, both by choice. The code must still be production ready: nothing may assume it will never be deployed.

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
- Run migrations from `api/` with `uv run alembic upgrade head`. Use `py -3.13 -m uv` if uv is missing from PATH on Windows. The migrations are `0001_auth`, `0002_reviews`, `0003_voice` and `0004_settings`, with Alembic's version table in a `migrations` schema. They were rewritten on 1 December 2026, so reset a database migrated before then with `docker compose down -v` and `docker compose up -d --wait db`.
- Run `uv run python dev.py` from `api/` (port 8080) and `pnpm dev` from `web/` (port 3000). Browse through `http://localhost:3000` so the origin matches the backend configuration.

## Status

| Area                  | State                                                                                                                                                                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub sign-in        | Implemented on both sides and used in real sign-ins. Two-account isolation not yet checked.                                                                                                                                                                                                                |
| Reviews               | Repo, branch and pull request creation, the paged list (10, 20 or 30 a page), deletion and the 30-review limit, on both sides. Reviews never expire.                                                                                                                                                       |
| Repository picker     | Implemented on both sides: the user's repositories, search over every branch and open pull request, pasted links and the private code notice. Not tried against a real private installation. The GitHub App needs read-only Contents, Pull requests and Metadata permissions, and `GITHUB_APP_SLUG` set.   |
| Review call           | Built on both sides and used in real calls of public repositories in repo mode. The reviewer's lessons from those calls are in the [reviewer prompt notes](api/app/services/voice/AGENTS.md). It still sometimes stalls after a tool (see web handoffs). Branch and pull request calls not yet tried live. |
| Code viewer           | File tree, changed files, tabs, Shiki highlighting, highlight and selection. Opens each file the reviewer reads.                                                                                                                                                                                           |
| Results and summaries | `/reviews/[id]/results` shows the summary, code discussed and transcript (with tool turns), polling until final. The API writes the summary with the LLM after `end`, claimed in the database so one worker writes it, and resumes pending ones on start.                                                  |
| User settings         | Each user picks the reviewer's voice from the fixed list in Settings.                                                                                                                                                                                                                                      |

## Next work

1. **Both: run end to end.** Review one private repository with the GitHub App really installed, one branch and one pull request, each with a live call. Verify tool calls, viewer sync, finalisation, transcript and summary links at the pinned revisions. Sign in with two GitHub accounts and check each sees only its own reviews. Record what breaks here.
2. **Web: clean up the frontend.** Restyle the stock shadcn components and tidy the code against `web/CODING-STANDARDS.md`.
3. **Both: generate the web's API types from OpenAPI** instead of copying the Pydantic models by hand (see known issues). Do it with the frontend cleanup.
4. **API: expose the resolved branch names** as `head_ref` and `base_ref` next to the pinned SHAs, in the review contract. The web then shows them on the list, room and results.
5. **API: log outside `dev.py`.** The `app.*` loggers are configured only by the launcher, so under a plain `uvicorn` run their info lines disappear and only warnings and errors show. Ship a log config file that the production command in `api/README.md` passes with `--log-config`, or configure the `app` logger at startup without touching Uvicorn's own loggers. Update the README's production command.
6. **API: small tidy-ups.**
   - Rename the Swagger tag `settings` to `user`, matching the route folder. Keep the `settings.user_settings` table: `user` is reserved in PostgreSQL.
   - Replace `ANTHROPIC_API_KEY` and `Config.llm_api_key` with one `LLM_API_KEY` in `LLMConfig`, so another provider is only a model change and its Pydantic AI extra.
   - List every variable in `api/.env.example`, with optional ones commented out at their defaults, and keep the README's table in step.
   - Make `app_name` a constant instead of a setting, and drop `APP_NAME` from `.env.example`.
7. **Later: transcript autosave.** Save bounded JSONB drafts every 10–15 seconds when there are new completed turns, using an increasing revision per review to drop stale saves. Flush and finalise atomically, and reject saves after finalisation. Keep audio and provider credentials out of storage. Show interrupted results when a call drops before its summary. Until then, a tab that crashes before `end` loses its transcript.

## API handoffs from the web

The web app needs these API changes. Move each into the relevant contract when it is implemented, and remove it from here.

- **Delete several reviews in one request.** The reviews list now lets the user select reviews and delete them together, which matters because each user can keep only `max_reviews` and clearing old ones one at a time is slow. Until there's an endpoint, the web calls `DELETE /reviews/{id}` once per selected review, at most 30 (the largest list page) in parallel. Please add:
  - `POST /reviews/delete` with `{review_ids: string[]}`: 1 to 30 unique review IDs, rejected with a validation error otherwise.
  - Delete each of the user's reviews independently, with the same rules as `DELETE /reviews/{id}`: refuse a review whose call is connecting or active (`review_in_progress`), and treat another user's review as not found (`review_not_found`), so the endpoint never reveals whether it exists.
  - Return success with `{deleted: string[], not_deleted: [{review_id, error: {code, message}}]}`, even when some weren't deleted, so the web can say "Deleted 4 reviews. 1 couldn't be deleted: …". The web counts `review_not_found` as already deleted.
  - Update the review contract and tell the web here; it will then switch to the one request.

## Web handoffs from the API

- **The reviewer still stops after a tool.** In the latest four-minute call it stopped four times, leaving the user to prompt it: after "Let me find where the Command K menu is implemented", after "There is a command-k folder. Let me look inside", partway through "The component starts by grouping…", and after "Let me show you the actual rendering part". The API's prompt now says, for every tool, to keep going until the answer is complete. The web now nudges the reviewer: if no reply starts 5 seconds after the last tool result, with no lookups running and the user not speaking, it sends `response.create` once. If the previous reply was never reported done (the SDK holds its request until `response.done` and has no way to release it), it sends `response.cancel` instead, which closes that reply and lets the held request go. Saved transcripts now include tool turns. Still to do:
  - Try a live call in development and record here which `[review call] no reply … after <tool>'s result` warning appears ("asking for one" or "cancelling that reply"), and whether the nudge got the reviewer talking again, so the API side can tell whether the prompt change was enough.
- **Content-Security-Policy.** Pages show untrusted repository code, pull request titles and transcripts, so add a CSP: the project isn't hosted, but production-ready code needs one. It limits what injected script could load or contact if escaping ever fails. Set it per request in `src/proxy.ts` with a fresh nonce, following the Next.js CSP guide, so Next.js's own inline scripts carry the nonce. Roughly:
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
4. End the call within `max_duration_seconds`: close the socket, then `POST /reviews/{id}/end` with `{outcome, transcript}`. `end` is accepted once; a repeat returns the review unchanged.
5. Show `GET /reviews/{id}/results`. `summary_status` is `pending` until the call ends and, for a completed call, while the API writes its summary, then `available` or `unavailable`. `final` is true once both the review and its summary have settled. `files_discussed` links to GitHub at the pinned commits.

If the tab never calls `end`, the review reads as `interrupted` about 30 seconds after the call's maximum duration, keeping the references already recorded.

## Known issues

- **Hand-copied web types.** They mirror the Pydantic models instead of being generated from OpenAPI.
- **Production proxy headers.** Run the API with Uvicorn's `--no-proxy-headers` and set `TRUSTED_PROXY_IPS` to the Next.js server, or the sign-in rate limit can be fooled with a forged `X-Forwarded-For`. The production command in `api/README.md` does this.
- **Anyone with a GitHub account can sign in** to a running instance, and the daily voice budget is shared by every user. The project isn't hosted, so this is left as is. Whoever hosts an instance pays for every call and should add a login allowlist or per-user limits first; both READMEs say so.

## Maintaining this file

- Commit finished work with a message that says what changed and why. That replaces dated change notes here.
- Edit this file only when status, next work, a known issue or the local setup changes. Replace outdated text instead of adding to it.
- Change a contract `AGENTS.md` in the same commit as the code that changes the contract.
- Keep verification results in commit messages or CI, not here.
- Never record secrets, private configuration or transcripts.
