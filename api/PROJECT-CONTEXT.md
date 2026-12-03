# API project context

Read [CODING-STANDARDS.md](CODING-STANDARDS.md) and the root [AGENTS.md](../AGENTS.md) as well. This file records API-specific structure, contracts and operational decisions; keep it current when they change. Read [shared context](../AGENTS-CONTEXT-SHARE.md) for cross-project state and handoff notes.

## Product and scope

FastAPI owns access control, business logic and provider integrations for CodeRTR, a hands-free review tool for GitHub repos, branches and PRs, public or private through the GitHub App. Next.js owns the browser experience. Follow the contracts in [routes/auth](app/routes/auth/AGENTS.md) and [routes/reviews](app/routes/reviews/AGENTS.md) for the shared API.

## Application composition

- `main.py` constructs the provider clients, the auth, review, voice and code services, and the background cleanup task, which is the only cleanup path. Keep business logic in the services. Lifespan closes owned clients and the database.
- `create_app` logs construction errors and serves the unhealthy fallback with HTTP 503 and `app_unhealthy`. Request-level failures do not affect app health.
- Keep provider clients and payload models in `app/integrations/`. GitHub OAuth and repository access use the shared HTTP client. Standalone Realtime uses the ElevenLabs SDK.
- Register module-level route collections directly in `app/routes/router.py` and apply collection-wide guards from `app/middleware/` at inclusion: `require_browser_origin` on `/auth`, and it with `require_auth` on `/github` and `/reviews`. Handlers get the signed-in user from `CurrentIdentity`, which reuses `require_auth`'s lookup. `register_middleware` wraps every request in, from outermost: proxy headers, request ID and logging, `Cache-Control: no-store`, CORS, and the 1 MiB body limit. Auth and review endpoints declare typed service dependencies from `app/dependencies.py`, which expose the instances supplied by lifespan. Review rules are split by job: `services/reviews/` (the `/github` picker's repositories, branches and open pull requests, then create, read, list, delete), `services/code/` (pinned code reads and highlight checks) and `services/voice/` (the call, its prompt and tools, highlights and results). Code receives `ReviewService`; voice receives `ReviewService` and `CodeService`. Database access lives in `app/repositories/<name>/`, one repository per service that owns tables (`reviews`, `voice`, `auth`).

## Response, configuration and authentication contracts

- All application JSON endpoints use `SuccessResponse[T]` or `ErrorResponse` from `app/utils/responses.py`: `{success, data, error}`. Errors retain meaningful HTTP status codes and use `{code, message}`; never expose exception details. Global handlers cover HTTP, validation, and unexpected errors. Swagger/OpenAPI and protocol-level responses (such as CORS preflight) keep their native formats.
- Successful `data` must be a Pydantic object DTO; wrap collections in named fields (for example `SearchResponse.matches`), never return a bare list. Success always has `error: null`; failure always has `data: null`.
- Raise `AppError` from `app/utils/errors.py` for expected application failures, using stable semantic codes such as `review_not_found` or `github_unavailable`. Do not use codes such as `http_404` or parse message text. Keep response models and documented errors accurate in OpenAPI.
- Use validated environment settings with unprefixed names (APP_NAME, CORS_ORIGINS, ELEVENLABS_API_KEY, etc.) from this project's own `.env`. Do not add an application-wide environment prefix. Never embed credentials. Keep CORS origins explicit.
- Authentication uses opaque DB session cookies through the `require_auth` guard in `app/middleware/guards/auth.py`, `AuthService` and `AuthRepository` via the shared transaction helper in `app/utils/transaction.py` (tables in `app/repositories/auth/auth_map.py`), with SQLAlchemy/asyncpg and Alembic in the auth schema. Never reintroduce JWT/JWKS or treat a cookie value as a user ID. Service credentials remain server-side.

## Development environment

- Use port 8080 for the backend development server; port 3000 is reserved for the frontend.

## Reviews and route protection

- Require the signed-in user for every review route. Lookups are scoped to that user. Pass the signed-in session's GitHub user access token into provider reads after ownership checks. Keep GitHub and ElevenLabs credentials on the backend.
- The auth guard and handlers that declare `CurrentIdentity` share the same session dependency. FastAPI caches its result for that request.
- `GET /reviews` lists the signed-in user's resolved reviews from PostgreSQL in descending creation order, using `data.reviews` and the same `Review` shape as the detail route.
- Browser mutations require an exact configured Origin, `X-Requested-With: codertr-web`, and JSON when a body exists. Reject cross-site Fetch Metadata. Next.js validates its incoming browser actions before forwarding them. Health stays public.
- Serve only repositories the user can read through the GitHub App, checked with their token on every read, and pinned commits. The GitHub client's cache is shared between users, so every code read checks the repository with the user's token first. Private code is stored with the review and sent to ElevenLabs during a call. Treat repo and search content as untrusted data. Serve bounded files, diffs and tool context. Validate code references against the displayed revision and line range.
- FastAPI issues one short-lived Realtime credential per review. The browser owns audio and direct provider WebSocket shutdown, then submits transcript and optional summary through the authenticated end route. Never expose a credential beyond the start response or log credentials, transcripts or prompts. Use `Cache-Control: no-store` on review responses.
- PostgreSQL stores reviews in `reviews.reviews`, linked to `auth.users`, through `ReviewService`. Creation resolves the target on GitHub first, then inserts the complete row; there is no idempotency key or creation rate limit, since GitHub calls use each user's own token. Each user keeps at most `MAX_REVIEWS_PER_USER` (30) reviews, listed in pages, which bounds storage now that reviews never expire; the count is rechecked under a per-owner advisory lock when saving. `VoiceService` stores each review's call in `voice.calls` and its highlighted code in `voice.file_references`; both are deleted with their review. A review's `state` is `ready` until its call starts, then the call's state. A call past its finalisation deadline reads as interrupted, ending at that deadline. Voice changes lock the review row through `ReviewService.find_review`, and reads never take locks. A transaction-level advisory lock keeps the call slot count exact across workers. Under the same lock, `start` checks the global daily budget (`DAILY_VOICE_MINUTES`, per UTC day) in `voice.usage`: it charges the full call duration, `end` lowers the charge to the time the call ran, and a failed credential request charges nothing. `voice.usage` has no foreign key, so deleting reviews never frees budget. Provider calls run outside these transactions.
- `UserSettingsService` stores each user's settings in `settings.user_settings`, deleted with the user. A null `voice` means the default. The offered voices are fixed in `VOICES` (ElevenLabs built-in voices; Library voices must be added to the account before ElevenLabs accepts them), and the service refuses to start if `ELEVENLABS_REALTIME_VOICE` is not one of them. `start` reads the owner's voice in the slot transaction and issues the credential with it.
- Review metadata, code references and submitted results survive API restarts and stay until the owner deletes the review with `DELETE /reviews/{id}`, which is refused during a call. Transcript autosave remains deferred. Realtime credentials and raw audio are never stored.

## Current authentication and database state

- FastAPI owns GitHub App OAuth and opaque DB sessions. SQLAlchemy/asyncpg and Alembic manage one schema per area, each created by its own explicit migration: `0001_auth`, `0002_reviews`, `0003_voice` and `0004_settings`. Alembic's version table lives in a separate `migrations` schema, and migrations compare only the app's schemas. While the project has no data worth keeping, change a feature's own migration rather than adding one on top, and reset local databases. "Session" means a sign-in session only; reviews and calls never use the word.
- The application cookie is HttpOnly, SameSite=Strict, Path=/, without Domain. HTTPS uses Secure `__Host-session_id`; explicit plain HTTP development uses `session_id`. The temporary OAuth cookie uses SameSite=Lax for GitHub's top-level callback and expires after five minutes.
- The database stores hashed browser session IDs, encrypted GitHub access tokens, and short-lived OAuth attempts containing hashed state and nonce plus an encrypted PKCE verifier. Matching attempts are claimed atomically. Sessions expire at or before the GitHub access token and reauthentication issues a new session. The API cleans expired records in the background.
- OAuth start is rate limited to 60 requests per minute per visitor IP, taken from `X-Forwarded-For` only when the connection comes from `TRUSTED_PROXY_IPS`. Callback requests use the BFF's fixed JSON POST and require matching state and the browser nonce.
- Backend `.env` and `.env.example` use matching sections. Preserve local values and never print credentials or copy them into documentation.

## Plans and handoffs

- [GitHub sign-in contract](app/routes/auth/AGENTS.md): authoritative endpoints, browser callback, cookies and CSRF handling.
- [API README](README.md) covers runtime commands and provider setup. The [review API contract](app/routes/reviews/AGENTS.md) defines the reviews API, the [user settings contract](app/routes/user_settings/AGENTS.md) defines voices and settings, the [reviewer prompt notes](app/services/voice/AGENTS.md) explain how the voice reviewer is instructed, and the [shared context](../AGENTS-CONTEXT-SHARE.md) tracks remaining work.
- Update this file when API decisions change and automatically update root shared context after meaningful work. Preserve other agents' contributions; distinguish implemented behavior, user-reported acceptance and unverified live integrations.
