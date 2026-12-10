# API agent instructions

Before any change in this project, including code, configuration, tests, scripts or documentation, read this file, the repository's [AGENTS.md](../AGENTS.md), which applies across the repository, and [AGENTS-CONTEXT-SHARE.md](../AGENTS-CONTEXT-SHARE.md) for current cross-project state. Current user instructions and the root guidelines take precedence.

This file has two parts: the coding standards, which are reusable Python and FastAPI rules, and the project context, which is this API's architecture, contracts and runtime decisions. Follow the verification requirements in the coding standards before finishing. Add deeper `AGENTS.md` files only when a directory needs distinct rules.

## Coding standards

These are reusable Python and FastAPI practices; app-specific decisions belong in the project context below.

Prefer straightforward, cohesive modules and explicit dependencies. Do not copy an existing pattern that conflicts with these rules; explain the mismatch and follow the applicable instructions.

### Structure and dependency management

- Use Python 3.12+ and the installable `app/` package. Use absolute package imports; never modify `sys.path`.
- Keep every `__init__.py` limited to a single `#` comment. Do not add docstrings, imports, re-exports, or initialisation logic to these files.
- Construct services once per application and pass dependencies through their constructors. Give each the `Config` section it uses (`config.auth`, `config.review`) or single values, never the whole `Config`; only `main.py`, routes, guards and middleware read the whole `Config`. Make constructors that take more than one dependency keyword-only (`*`) and call them with named arguments, assigning one attribute per line. Expose service instances through lifespan and inject them into handlers with typed `Depends` parameters. Keep access to lifespan state in dependency functions. Reserve `app.state` for global application configuration/status: `healthy` and the validated `config`, read through `ConfigDependency`. Lifespan owns the shared HTTP client's cleanup. `create_app()` takes no arguments and reads `get_config()`. Tests build apps with `tests/build_app.py`, which supplies their config, a mock transport and a fake LLM, and should enter `TestClient` as a context manager to run lifespan.
- Every route collection has a matching subfolder: `routes/<name>/<name>.py`, with Pydantic request/response DTOs alongside it in `routes/<name>/<name>_dto.py`.
- Use a module-level `APIRouter` and decorate module-level endpoint functions, as in the health router.
- `routes/router.py` is the exception: keep this router aggregator directly in `routes/`, without its own subfolder.
- Every service has a matching subfolder: `services/<name>/<name>.py`. Name the primary business service class in PascalCase with a `Service` suffix, such as `AuthService` or `ReviewService`. Put service-specific supporting modules in that folder as needed.
- Put everything that wraps a request in `app/middleware/`, one class per module, named for its job. Two kinds:
  - **Middleware** runs on every request: a pure ASGI class with `__init__(self, app, *, options)` and `async __call__(scope, receive, send)` that passes non-HTTP scopes straight through. Add it only in `register_middleware` in `middleware/middleware.py`, which lists the whole stack in order.
  - **Guards** run on some routers: an `async def require_<thing>` dependency function in `middleware/guards/<thing>.py` that returns or raises `AppError`. Read config through `ConfigDependency`. Attach it at inclusion in `routes/router.py`. Use a class only when one guard takes different arguments on different routers.
- Put database access in `app/repositories/<name>/`: mapped tables in `<name>_map.py` and queries in `<name>_repository.py` (for example `AuthRepository`). Only repositories, `app/database.py`, `app/utils/transaction.py` and migrations import SQLAlchemy.
- Repositories never import from `services/` and make no business decisions. Each takes the transaction's session in its constructor, so methods take only the data they need. Name each method for what it does, such as `find_active_session`, `lock_owned` or `delete_expired`. Return mapped rows or plain values.
- `app/utils/transaction.py` gives every repository one shared database transaction. Services receive a `TransactionFactory` and write `async with self._transaction() as tx:` around each piece of database work, then call `tx.auth` or `tx.reviews`. The block commits on exit and rolls back if it raises. Keep provider calls outside it, and pass `tx` to a helper rather than opening a second one.
- Services may build mapped rows for inserts and update fields on rows a repository returns. They never import SQLAlchemy or `app/database.py`.
- Raise `AppError(code, message, status)` from `app/utils/errors.py` for every expected failure, in services, integrations and guards alike, with `retry_after=` when clients should wait. One handler in `utils/responses.py` turns it into the error envelope. `Database` raises its subclass `StorageUnavailable` (503 `storage_unavailable`), which passes through services untouched.
- Put external provider clients in `app/integrations/<provider>/`, whether they use HTTP directly or a provider SDK. Keep raw provider payloads in a `<provider>_payloads.py` that only the client reads, and the shapes the client returns in `<provider>_models.py`.
- Services must not contain HTTP routers or depend on FastAPI's `HTTPException`.
- Give each service one job, and name its methods for what they do (`create_review`, `start_call`, `read_diff`). Split a service when it grows unrelated groups of methods. Each service owns its tables, and only its repository methods write them. When a service needs another service's data or rules, inject that service and call its methods, which return models, never mapped records. To change its own data under another service's lock, a service passes its transaction in (`ReviewService.find_review(tx, …, lock=True)`).
- Add integration clients, persistence modules, and migrations only when needed. Do not build generic repository/service base classes or empty layers.
- Tests live under `tests/`, grouped by behaviour or feature as the project grows. `conftest.py` stubs sign-in and the browser-origin guard by default; a module that tests routes end to end sets `REAL_GUARDS = True` so those guards run.

### Python fundamentals

- Use descriptive `snake_case` names, `PascalCase` classes, explicit imports, and type annotations on function boundaries.
- Prefix a function, method or attribute with `_` only when it is private: used inside its own class or module and not meant for anyone else. Leave it unprefixed when other modules use it or are meant to, such as model mappers like `to_review`. Constants stay unprefixed `UPPER_CASE`. Never use another module's `_` names.
- Prefer small functions, composition, standard-library tools, and explicit dependencies.
- Use Pydantic for external data validation and settings. Keep internal data structures simple.
- Never use mutable default arguments. Use context managers for owned resources.
- Annotate functions decorated with `@asynccontextmanager` as `AsyncGenerator[YieldType, None]` using `collections.abc`.
- Catch specific exceptions at appropriate boundaries; do not silently swallow failures or expose internal exception details to clients.
- Write docstrings for public interfaces whose purpose or constraints are not obvious; avoid comments that restate code.

Explain complex regular expressions in a nearby comment covering purpose, matching rules and important edge cases. Prefer plain string operations where clearer.

### FastAPI fundamentals

- Declare explicit response models and HTTP status codes where appropriate.
- Keep routers thin: validate HTTP input, inject dependencies, call application logic, and translate known failures into HTTP responses.
- Use `Depends` with `Annotated` for shared request dependencies when needed.
- Use `async def` for awaitable I/O; never run blocking network or database calls on the event loop. Plain `def` is appropriate for synchronous handlers.
- Manage shared clients through FastAPI lifespan when introduced, and close them on shutdown.
- Use explicit timeouts on outbound requests. Add bounded retries only where the operation can safely be retried.
- Verify webhook signatures before processing payloads and make ingestion idempotent when webhooks are added.

### Tooling and verification

- `pyproject.toml` is the dependency and tool configuration source. Commit `uv.lock`; use `uv sync --locked` for reproducible installs.
- Run commands from `api/`: `uv run ruff format --check .`, `uv run ruff check .`, `uv run mypy app`, and `uv run pytest`.
- Tests must not require live credentials or network access. Use `build_app` with mock transports and constructor-injected services; do not introduce production dependency overrides.
- Update `.env.example` and `README.md` whenever setup changes.

Run checks from `api/` for code changes:

```powershell
uv run ruff format --check .
uv run ruff check .
uv run mypy app
uv run pytest
```

Use `py -3.13 -m uv` on this Windows machine if `uv` is unavailable on PATH. For documentation-only changes, verify formatting, links and preservation of the applicable rules; runtime tests are unnecessary. Report checks that could not run. Integration tests use a disposable PostgreSQL database when TEST_DATABASE_URL is supplied, never live GitHub or voice services.

## Project context

API-specific structure, contracts and operational decisions. Keep this section current when they change.

### Product and scope

FastAPI owns access control, business logic and provider integrations for CodeRTR, a hands-free review tool for GitHub repos, branches and PRs, public or private through the GitHub App. Next.js owns the browser experience. Follow the contracts in [routes/auth](app/routes/auth/AGENTS.md) and [routes/reviews](app/routes/reviews/AGENTS.md) for the shared API.

### Application composition

- `main.py` constructs the provider clients, the auth, review, voice and code services, and the background cleanup task, which is the only cleanup path. Keep business logic in the services. Lifespan closes owned clients and the database.
- `create_app` logs construction errors and serves the unhealthy fallback with HTTP 503 and `app_unhealthy`. Request-level failures do not affect app health.
- Keep provider clients and payload models in `app/integrations/`. GitHub OAuth and repository access use the shared HTTP client. Standalone Realtime uses the ElevenLabs SDK.
- Register module-level route collections directly in `app/routes/router.py` and apply collection-wide guards from `app/middleware/` at inclusion: `require_browser_origin` on `/auth`, and it with `require_auth` on `/github` and `/reviews`. Handlers get the signed-in user from `CurrentIdentity`, which reuses `require_auth`'s lookup. `register_middleware` wraps every request in, from outermost: proxy headers, request ID and logging, `Cache-Control: no-store`, CORS, and the 1 MiB body limit. Auth and review endpoints declare typed service dependencies from `app/dependencies.py`, which expose the instances supplied by lifespan. Review rules are split by job: `services/reviews/` (the `/github` picker's repositories, branches and open pull requests, then create, read, list, delete), `services/code/` (pinned code reads and highlight checks) and `services/voice/` (the call, its prompt and tools, highlights and results). Code receives `ReviewService`; voice receives `ReviewService` and `CodeService`. Database access lives in `app/repositories/<name>/`, one repository per service that owns tables (`reviews`, `voice`, `auth`).

### Response, configuration and authentication contracts

- All application JSON endpoints use `SuccessResponse[T]` or `ErrorResponse` from `app/utils/responses.py`: `{success, data, error}`. Errors retain meaningful HTTP status codes and use `{code, message}`; never expose exception details. Global handlers cover HTTP, validation, and unexpected errors. Swagger/OpenAPI and protocol-level responses (such as CORS preflight) keep their native formats.
- Successful `data` must be a Pydantic object DTO; wrap collections in named fields (for example `SearchResponse.matches`), never return a bare list. Success always has `error: null`; failure always has `data: null`.
- Raise `AppError` from `app/utils/errors.py` for expected application failures, using stable semantic codes such as `review_not_found` or `github_unavailable`. Do not use codes such as `http_404` or parse message text. Keep response models and documented errors accurate in OpenAPI.
- Use validated environment settings with unprefixed names (APP_NAME, CORS_ORIGINS, ELEVENLABS_API_KEY, etc.) from this project's own `.env`. Do not add an application-wide environment prefix. Never embed credentials. Keep CORS origins explicit.
- Authentication uses opaque DB session cookies through the `require_auth` guard in `app/middleware/guards/auth.py`, `AuthService` and `AuthRepository` via the shared transaction helper in `app/utils/transaction.py` (tables in `app/repositories/auth/auth_map.py`), with SQLAlchemy/asyncpg and Alembic in the auth schema. Never reintroduce JWT/JWKS or treat a cookie value as a user ID. Service credentials remain server-side.

### Development environment

- Use port 8080 for the backend development server; port 3000 is reserved for the frontend.

### Reviews and route protection

- Require the signed-in user for every review route. Lookups are scoped to that user. Pass the signed-in session's GitHub user access token into provider reads after ownership checks. Keep GitHub and ElevenLabs credentials on the backend.
- The auth guard and handlers that declare `CurrentIdentity` share the same session dependency. FastAPI caches its result for that request.
- `GET /reviews` lists the signed-in user's resolved reviews from PostgreSQL in descending creation order, using `data.reviews` and the same `Review` shape as the detail route.
- Browser mutations require an exact configured Origin, `X-Requested-With: codertr-web`, and JSON when a body exists. Reject cross-site Fetch Metadata. Next.js validates its incoming browser actions before forwarding them. Health stays public.
- Serve only repositories the user can read through the GitHub App, checked with their token on every read, and pinned commits. The GitHub client's cache is shared between users, so every code read checks the repository with the user's token first. Private code is stored with the review and sent to ElevenLabs during a call. Treat repo and search content as untrusted data. Serve bounded files, diffs and tool context. Validate code references against the displayed revision and line range.
- FastAPI issues one short-lived Realtime credential per review. The browser owns audio and direct provider WebSocket shutdown, then submits the transcript through the authenticated end route; the API writes the summary from it. Never expose a credential beyond the start response or log credentials, transcripts or prompts. Use `Cache-Control: no-store` on review responses.
- PostgreSQL stores reviews in `reviews.reviews`, linked to `auth.users`, through `ReviewService`. Creation resolves the target on GitHub first, then inserts the complete row; there is no idempotency key or creation rate limit, since GitHub calls use each user's own token. Each user keeps at most `MAX_REVIEWS_PER_USER` (30) reviews, listed in pages, which bounds storage now that reviews never expire; the count is rechecked under a per-owner advisory lock when saving. `VoiceService` stores each review's call in `voice.calls` and its highlighted code in `voice.file_references`; both are deleted with their review. A review's `state` is `ready` until its call starts, then the call's state. A call past its finalisation deadline reads as interrupted, ending at that deadline. Voice changes lock the review row through `ReviewService.find_review`, and reads never take locks. A transaction-level advisory lock keeps the call slot count exact across workers. Under the same lock, `start` checks the global daily budget (`REVIEW_DAILY_VOICE_MINUTES`, per UTC day) in `voice.usage`: it charges the full call duration, `end` lowers the charge to the time the call ran, and a failed credential request charges nothing. `voice.usage` has no foreign key, so deleting reviews never frees budget. Provider calls run outside these transactions.
- `UserService` stores each user's settings in `settings.user_settings`, deleted with the user. A null `voice` means the default. The offered voices are fixed in `VOICES` (ElevenLabs built-in voices; Library voices must be added to the account before ElevenLabs accepts them), and the service refuses to start if `ELEVENLABS_REALTIME_VOICE` is not one of them. `start` reads the owner's voice in the slot transaction and issues the credential with it.
- Review metadata, code references and submitted results survive API restarts and stay until the owner deletes the review with `DELETE /reviews/{id}`, which is refused during a call. Transcript autosave remains deferred. Realtime credentials and raw audio are never stored.

### Current authentication and database state

- FastAPI owns GitHub App OAuth and opaque DB sessions. SQLAlchemy/asyncpg and Alembic manage one schema per area, each created by its own explicit migration: `0001_auth`, `0002_reviews`, `0003_voice` and `0004_settings`. Alembic's version table lives in a separate `migrations` schema, and migrations compare only the app's schemas. While the project has no data worth keeping, change a feature's own migration rather than adding one on top, and reset local databases. "Session" means a sign-in session only; reviews and calls never use the word.
- The application cookie is HttpOnly, SameSite=Strict, Path=/, without Domain. HTTPS uses Secure `__Host-session_id`; explicit plain HTTP development uses `session_id`. The temporary OAuth cookie uses SameSite=Lax for GitHub's top-level callback and expires after five minutes.
- The database stores hashed browser session IDs, encrypted GitHub access tokens, and short-lived OAuth attempts containing hashed state and nonce plus an encrypted PKCE verifier. Matching attempts are claimed atomically. Sessions expire at or before the GitHub access token and reauthentication issues a new session. The API cleans expired records in the background.
- OAuth start is rate limited to 60 requests per minute per visitor IP, taken from `X-Forwarded-For` only when the connection comes from `TRUSTED_PROXY_IPS`. Callback requests use the BFF's fixed JSON POST and require matching state and the browser nonce.
- Backend `.env` and `.env.example` use matching sections. Preserve local values and never print credentials or copy them into documentation.

### Plans and handoffs

- [GitHub sign-in contract](app/routes/auth/AGENTS.md): authoritative endpoints, browser callback, cookies and CSRF handling.
- [API README](README.md) covers runtime commands and provider setup. The [review API contract](app/routes/reviews/AGENTS.md) defines the reviews API, the [user settings contract](app/routes/user/AGENTS.md) defines voices and settings, the [reviewer prompt notes](app/services/voice/AGENTS.md) explain how the voice reviewer is instructed, and the [shared context](../AGENTS-CONTEXT-SHARE.md) tracks remaining work.
- Update this section when API decisions change and automatically update root shared context after meaningful work. Preserve other agents' contributions; distinguish implemented behavior, user-reported acceptance and unverified live integrations.
