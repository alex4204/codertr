# Coding standards

Read these before any API change, together with [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) and the repository's [AGENTS.md](../AGENTS.md). These are reusable Python/FastAPI practices; app-specific decisions belong in project context. Current user instructions and root guidelines take precedence.

Prefer straightforward, cohesive modules and explicit dependencies. Do not copy an existing pattern that conflicts with these rules; explain the mismatch and follow the applicable instructions.

## Structure and dependency management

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

## Python fundamentals

- Use descriptive `snake_case` names, `PascalCase` classes, explicit imports, and type annotations on function boundaries.
- Prefix a function, method or attribute with `_` only when it is private: used inside its own class or module and not meant for anyone else. Leave it unprefixed when other modules use it or are meant to, such as model mappers like `to_review`. Constants stay unprefixed `UPPER_CASE`. Never use another module's `_` names.
- Prefer small functions, composition, standard-library tools, and explicit dependencies.
- Use Pydantic for external data validation and settings. Keep internal data structures simple.
- Never use mutable default arguments. Use context managers for owned resources.
- Annotate functions decorated with `@asynccontextmanager` as `AsyncGenerator[YieldType, None]` using `collections.abc`.
- Catch specific exceptions at appropriate boundaries; do not silently swallow failures or expose internal exception details to clients.
- Write docstrings for public interfaces whose purpose or constraints are not obvious; avoid comments that restate code.

Explain complex regular expressions in a nearby comment covering purpose, matching rules and important edge cases. Prefer plain string operations where clearer.

## FastAPI fundamentals

- Declare explicit response models and HTTP status codes where appropriate.
- Keep routers thin: validate HTTP input, inject dependencies, call application logic, and translate known failures into HTTP responses.
- Use `Depends` with `Annotated` for shared request dependencies when needed.
- Use `async def` for awaitable I/O; never run blocking network or database calls on the event loop. Plain `def` is appropriate for synchronous handlers.
- Manage shared clients through FastAPI lifespan when introduced, and close them on shutdown.
- Use explicit timeouts on outbound requests. Add bounded retries only where the operation can safely be retried.
- Verify webhook signatures before processing payloads and make ingestion idempotent when webhooks are added.

## Tooling and verification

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
