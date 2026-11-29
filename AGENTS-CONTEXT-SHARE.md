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
- Run migrations from `api/` with `uv run alembic upgrade head`. Use `py -3.13 -m uv` if uv is missing from PATH on Windows.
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

## Known issues

These come from the 2026-11-29 audit and have not been fixed yet.

- **Shared rate limit.** The sign-in start rate limit keys on `request.client.host`, which is the Next.js server for every visitor, so all users share one bucket.
- **Global review lock.** `lock_admission` serialises every review creation, start and cleanup across all users, and creation busy-waits on it.
- **Reads take row locks.** `ReviewStore.owned()` always uses `SELECT … FOR UPDATE`, so result polls and tool reads block `/end`.
- **Cookie relay crash risk.** The web `apiFetch` relays `Set-Cookie` on every call, including Server Component reads, where Next.js forbids setting cookies.
- **States that never happen.** `ending`, `processing` and `expired` are in the contract and the web types, but the database constraint never allows them.
- **Error handling.** The database layer raises `AuthError` for review storage failures. Four overlapping error types use two handlers.
- **Duplicate cleanup.** It runs in a loop inside every API worker and also in `cleanup_auth.py`.
- **Hand-copied web types.** They mirror the Pydantic models instead of being generated from OpenAPI.
- **No web CI.** Only `.github/workflows/api.yml` exists.

## Maintaining this file

- Commit finished work with a message that says what changed and why. That replaces dated change notes here.
- Edit this file only when status, next work, a known issue or the local setup changes. Replace outdated text instead of adding to it.
- Change a contract `AGENTS.md` in the same commit as the code that changes the contract.
- Keep verification results in commit messages or CI, not here.
- Never record secrets, private configuration or transcripts.
