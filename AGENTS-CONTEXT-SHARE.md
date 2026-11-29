# Shared project context

CodeRTR is a hands-free review tool for public GitHub repositories, branches and pull requests. FastAPI owns auth, access control, GitHub reads and review storage. Next.js owns the browser experience, including audio and review tools.

The backend and frontend share the [review contract](#review-api-contract), [Realtime tools](#realtime-review-tools), [GitHub sign-in contract](#github-sign-in-contract) and [next work](#next-work) here.

## Local workspace

- Open `codertr.code-workspace` from the repository root. The workspace has separate repository, API and web roots. Both existing T3 histories stayed attached when the folder moved.
- Start PostgreSQL with `docker compose up -d --wait db`. The Compose project is `codertr` and uses `codertr_db-data`. The previous development volume was preserved.
- Run migrations explicitly from `api/` with `uv run alembic upgrade head`. The current local database reached `0002_review_sessions` with no schema drift. Use `py -3.13 -m uv` if uv is absent from PATH on Windows.
- Run `uv run python dev.py` from `api/` for port 8080 and `pnpm dev` from `web/` for port 3000. Browse through `http://localhost:3000` so the browser origin matches the backend configuration.

## Implemented and verified

- FastAPI supports GitHub App OAuth with state, PKCE, encrypted per-session GitHub tokens and opaque HttpOnly cookies. Mutations use the existing origin guard and `X-Requested-With: codertr-web`. Local OAuth credentials and the callback URL are configured. The last HTTP smoke check verified health, unauthenticated review rejection and OAuth start. The full browser callback still needs acceptance.
- FastAPI supports creation, listing and pinned reads for repo, branch and PR reviews. PostgreSQL stores the review, limits, references and submitted results. The list is owner-scoped, newest first and limited to retained reviews. The current default expiry is two hours.
- FastAPI can mint standalone ElevenLabs Realtime credentials. Mini, Brian, semantic VAD and the ten-minute cap are the defaults. Live credential issuance passed. Browser audio, tool callbacks and finalisation still need a live review.
- The frontend cutover added the signed-in review home, three-mode creation with a local microphone check and a basic detail page. Reusable theme, orb and microphone components carry forward. The frontend agent owns the GitHub sign-in UI, callback, code viewer and Realtime room. The user plans to restyle the stock shadcn components later.
- The latest backend OAuth checks passed with Ruff, mypy and 52 tests, including real PostgreSQL migration, replay and two-user isolation cases. Pyright reported zero application deprecations after the context-manager return annotations were fixed. Separate TestClient and Alembic tooling warnings remain. The frontend cutover reported formatting, lint, typecheck, 46 tests and build passing. These are prior verification results.

- The frontend GitHub sign-in is wired (2026-11-27). `/login` has one button whose server action calls `POST /auth/github/start`, relays the attempt cookie and redirects only to `https://github.com`. The public `GET /auth/github/callback` Route Handler posts `{state, code}` or `{state, error: "access_denied"}` to FastAPI with `APP_ORIGIN` (default `http://localhost:3000`) as the Origin and the marker header, forwards the attempt cookie and relays every `Set-Cookie`. It returns a no-store, no-referrer page that meta-refreshes to `/reviews`, or to `/login?error=<code>`, which shows fixed messages only. The navigation shows `github_login`. The email-code form, its schemas, services, tests, the input-otp components and the `input-otp` dependency are removed. Web formatting, lint, typecheck, 39 tests and build passed. Against the running API, start set the attempt cookie and a forged callback came back as `invalid_oauth_attempt`. The user then confirmed a real GitHub sign-in in the browser; the two-account isolation check is still open. The sign-in page is one centred card with a full-width Continue with GitHub button. Brand logos that Heroicons lacks live in `web/src/components/icons/` (rule in its `AGENTS.md`). FastAPI's start rate limit keys on `request.client.host`, which is the Next.js server for every visitor behind the BFF.

## Next work

1. Accept GitHub sign-in in a real browser (the frontend is wired, see below). Verify that two GitHub accounts can sign in, create reviews and see only their own records.
2. Build the pinned code and diff viewer with file tabs, Shiki highlighting, line numbers, scroll-to and highlight ranges, and a partial-tree notice in both themes.
3. Connect the Realtime room. Handle microphone capture and playback, authenticated tool requests, selection context, viewer updates and transcript events. Poll results through Next.js. Show the summary, transcript and links to the exact GitHub lines discussed. Cover tool text formatting, selection, services and Route Handlers in frontend tests.
4. Run one public repository and one public PR or branch review end to end. Verify tool calls, viewer sync, finalisation, transcript and summary links at the pinned revisions.
5. Add owner-scoped review deletion and keep finished reviews until the owner deletes them. The current backend applies the two-hour expiry. Expose the resolved branch names as `head_ref` and `base_ref` alongside the pinned SHAs.
6. Add authenticated transcript autosave after the basic call works. Save bounded JSONB drafts every 10–15 seconds when there are new completed turns. Use an increasing revision per review to ignore stale or duplicate saves. Flush and finalise atomically and reject saves after finalisation. Keep audio and provider credentials out of storage. Decide draft retention and show interrupted results when a call drops before its summary. Test ownership, out-of-order saves, restarts and expiry.

## GitHub sign-in contract

The CodeRTR cutover uses a **GitHub App** with OAuth user authorization and expiring user access tokens. FastAPI owns exchange, session issuance, storage and authorization. Next.js owns the browser navigation and forwards cookies to FastAPI.

| FastAPI endpoint             | Request                                              | Success `data`                           | Cookies                                                            |
| ---------------------------- | ---------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| `POST /auth/github/start`    | Empty body                                           | `{authorization_url: string}`            | Sets the temporary OAuth cookie                                    |
| `POST /auth/github/callback` | `{state, code}` or `{state, error: "access_denied"}` | `{user: {id, github_login}, expires_at}` | Clears the temporary cookie and sets the session cookie on success |
| `GET /auth/session`          | Session cookie                                       | `{user: {id, github_login}, expires_at}` |                                                                    |
| `POST /auth/logout`          | Session cookie if present                            | `{logged_out: true}`                     | Clears the session cookie                                          |
| `POST /auth/logout-all`      | Session cookie                                       | `{logged_out: true}`                     | Clears the session cookie                                          |

All application responses use the existing envelope. `id` is a local UUID, `github_login` is a string, and `expires_at` is an ISO timestamp. GitHub account IDs and credentials stay server-side.

1. Replace the OTP form with a sign-in action that validates the incoming same-origin request and calls FastAPI's start endpoint. Forward the existing session cookie when available so FastAPI can rotate it after GitHub returns. Relay the temporary `Set-Cookie`, then redirect the browser to `data.authorization_url`.
2. Register `http://localhost:3000/auth/github/callback` as the GitHub App's authorization callback URL for HTTP development. Implement a Next.js **GET** Route Handler at that URL. Read GitHub's `state` and `code` query parameters and send them to the FastAPI **POST** endpoint in JSON. For denied consent relay the state and `error: "access_denied"`. Forward the temporary OAuth cookie and preserve every upstream `Set-Cookie` header individually.
3. The callback is a cross-site navigation from GitHub. The BFF's fixed upstream POST supplies the configured frontend `Origin`, `X-Requested-With: codertr-web`, and `Content-Type: application/json`. Avoid forwarding the callback's browser `Sec-Fetch-Site` to FastAPI. The callback is authenticated by the nonce cookie, single-use state, and PKCE. Keep the callback query and request body out of logs. Return a no-store, no-referrer response and navigate to a fixed same-origin `/reviews` from a document on the app origin so the Strict cookie is available on the first signed-in request. Verify this in a real browser.
4. The temporary cookie is `__Host-github_oauth` on HTTPS or `github_oauth` on local plain HTTP. It is HttpOnly, SameSite=Lax, Path=/, has a five-minute lifetime, and omits Domain. The app session keeps `__Host-session_id` on HTTPS or `session_id` on local HTTP, HttpOnly, SameSite=Strict, Path=/, and without Domain. Relay these attributes as issued. Production cookies are Secure.
5. Display `github_login` wherever the UI displayed email. Use `invalid_oauth_attempt` (400) for expired, missing or replayed attempts, `github_oauth_denied` (400) for cancellation, `github_oauth_failed` (502) for GitHub sign-in failure, and `rate_limited` (429) with `Retry-After` for throttled starts. A review GitHub call can return `github_reauthorization_required` (401); offer the sign-in action directly even if the local session can still display stored results. Route contracts for reviews and ElevenLabs retain their current shapes.

Backend settings are `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_CALLBACK_URL`, and `GITHUB_TOKEN_ENCRYPTION_KEY`. Fresh local databases must run the current migration chain, which starts with the rewritten `0001_auth_sessions`. Frontend acceptance requires a real GitHub App and two accounts.

## Review API contract

FastAPI implements the repo, branch and PR contract below. Use it for the frontend integration. The provider wire protocol and complete browser flow still need live acceptance in T1/T1a.

Browser endpoints require the signed-in session, return the envelope and send `Cache-Control: no-store`. Mutations require the browser-origin guard and `X-Requested-With: codertr-web`. Update the Next.js forwarding client to use this value for auth and review mutations. Paths are relative to the repository root, use forward slashes, and are validated.

### Objects

```
Repo {
  owner, name, full_name: string
  description: string | null
  language: string | null
  default_branch: string
  commit_sha: string            // pinned at creation
  html_url: string
}

Review {
  id: uuid
  repo: Repo
  target: ReviewTarget
  state: "ready" | "connecting" | "active" | "ending" | "processing"
       | "completed" | "interrupted" | "failed" | "expired"
  created_at, expires_at: datetime
  started_at, ended_at: datetime | null
}

TreeEntry { path: string, type: "file" | "dir", size: number | null }

File {
  path: string
  size: number
  language: string | null       // for highlighting, from the extension
  content: string               // UTF-8 text
  truncated: boolean            // content cut at the API's cap
  html_url: string              // GitHub blob URL at the pinned SHA
}

SearchMatch { path: string, fragments: string[], html_url: string }

TranscriptTurn { role: "agent" | "user", message: string, time_in_call_seconds: number }

Summary {
  overview: string
  topics: string[]
  suggestions: string[]
  open_questions: string[]
}

FileDiscussed { path: string, side: "head" | "before", commit_sha: string,
                start_line: number, end_line: number, html_url: string }
```

### Endpoints

| Method and path                | Request                                              | Success `data`                                                                                                 | Notes                                                                        |
| ------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `GET /reviews`                 |                                                      | `{reviews: Review[]}`                                                                                          | The signed-in user's retained reviews, newest first. Empty list if none.     |
| `GET /reviews/readiness`       |                                                      | `{available, code}`                                                                                            | Requires a signed-in session. Checks ElevenLabs configuration.               |
| `POST /reviews`                | A create mode body and UUID `Idempotency-Key` header | `{review}`                                                                                                     | 201. See the three modes below.                                              |
| `GET /reviews/{id}`            |                                                      | `{review}`                                                                                                     |                                                                              |
| `POST /reviews/{id}/start`     |                                                      | `{review, realtime: {client_secret, expires_at, model, websocket_url}, max_duration_seconds}`                  | One start per review. Treat the client secret as a credential.               |
| `POST /reviews/{id}/connected` |                                                      | `{review}`                                                                                                     |                                                                              |
| `POST /reviews/{id}/end`       | `{outcome, transcript, summary}`                     | `{review}`                                                                                                     | Finalise once. See the end request below.                                    |
| `GET /reviews/{id}/tree?path=` | `path` optional (root by default)                    | `{entries: TreeEntry[], truncated}`                                                                            | Direct children of `path`. `truncated` also covers the app's folder cap.     |
| `GET /reviews/{id}/file?path=` | `path` required                                      | `{file: File}`                                                                                                 | Binary files → `binary_file`.                                                |
| `GET /reviews/{id}/search?q=`  | `q` required, 1–200 chars                            | `{matches: SearchMatch[]}`                                                                                     | At most 20 matches. See the caveat below.                                    |
| `GET /reviews/{id}/results`    |                                                      | `{review_id, state, transcript, summary, summary_status, files_discussed: FileDiscussed[], final, expires_at}` | Pending is success. `summary_status`: `pending`, `available`, `unavailable`. |

FastAPI builds Realtime instructions from bounded pinned repo or comparison metadata. The model uses tools to read tree and file content on demand. The start response contains `realtime.client_secret`, Unix-second `realtime.expires_at`, `realtime.model`, `realtime.websocket_url` and the call duration. Keep the provider credential expiry separate from the review and call deadlines. Call `connected` only after the provider connects. Do not retry start automatically.

**End request.** The browser submits `{outcome: "completed" | "interrupted", transcript: TranscriptTurn[], summary: Summary | null}` to `POST /reviews/{id}/end`. FastAPI verifies the owner and enforces body, turn and summary size limits. For an explicit end, the browser stops microphone capture and requests the summary through a `submit_review_summary` function tool whose arguments match `Summary`. It waits within a bounded deadline, closes the audio connection and submits the captured results. A missing summary yields `summary_status: "unavailable"` and preserves any valid transcript. A drop before the browser can submit results leaves server-recorded references and is marked interrupted when the session deadline elapses. Results are terminal after the first accepted finalisation. The app treats browser-submitted transcript and summary as session data without provider attestation.

Search caveat: GitHub code search only indexes default branches and is limited to about 10 requests a minute. Results may not match the pinned SHA exactly; that is acceptable for v1. Return `github_rate_limited` with `Retry-After` when hit.

### Error codes

`unauthenticated` (existing), `integration_unavailable`, `invalid_repo_url`, `repo_not_found` (also used for private repos, so existence is not leaked), `github_unavailable`, `github_rate_limited` (with `Retry-After`), `review_not_found`, `session_expired`, `capacity_exceeded`, `invalid_path`, `path_not_found`, `binary_file`, `connection_failed`, `rate_limited` (existing). Review lifecycle and limits also return `idempotency_conflict`, `session_already_started`, `invalid_session_state`, `invalid_line_range`, `payload_too_large`, `file_too_large` or `tree_incomplete`. Missing summaries appear as a result status. A pending creation can return `review_creating` (409); retry with the same idempotency key. `review_storage_unavailable` (503) indicates unavailable review storage after authentication.

### Create modes and comparison endpoints

Keep `POST /reviews` and the user-scoped `Idempotency-Key`. Use a discriminated request body with three variants:

```text
{ mode: "repo", repo_url }
{ mode: "branch", repo_url, head_branch, base_branch? }
{ mode: "pull_request", pull_request_url }
```

Repo mode pins the default branch. Branch mode accepts the exact branch name, including names with slashes, and defaults the base to the default branch. PR mode resolves `/owner/repo/pull/{number}` and uses GitHub's base and head, including a public fork head. `repo_url` is the repository root with an optional `.git` suffix. Use separate fields for branch selection so no URL suffix is silently ignored.

Keep `repo` as the target repository metadata, with `repo.commit_sha` referring to the commit browsed by default. Add `review.target` with `mode`, a `head` revision, `base` and `merge_base` revisions for comparisons, and `pull_request_number` for PR mode. A revision contains `repo_full_name` and `commit_sha`. The base records the target branch tip. The merge base identifies the before side of the diff. Pin all revisions during creation and use those revisions throughout the session. Verify public visibility for every repository served, including fork heads.

| Method and path                 | Request                                                                  | Success `data`                                                                                                              |
| ------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `GET /reviews/{id}/changes`     | PR or branch session                                                     | `{changes, truncated}`. Changes contain `path`, nullable `previous_path`, `status`, `additions` and `deletions`.            |
| `GET /reviews/{id}/diff`        | `path` from the changes list                                             | `{change, patch, patch_status}`. `patch` is unified diff text or null. Status is `available`, `truncated` or `unavailable`. |
| `GET /reviews/{id}/file`        | Existing `path`, plus `side=head` (default) or `side=before`             | Existing `{file}`. `before` reads the merge-base revision using the old path when renamed.                                  |
| `POST /reviews/{id}/references` | `{path, side, start_line, end_line}` after a successful viewer highlight | `{reference}` with path, side, commit SHA, range and server-generated pinned URL.                                           |

Use the immutable comparison for both the changed-file list and patches. A missing patch can occur for binary files or upstream limits. Expose partial reads in the response and present a partial-coverage note in the review. Validate each reference against its pinned file and displayed line range. A removed line links to the before revision, and an added line links to the head. Return these deduplicated references in `files_discussed` so results link to what the viewer showed.

Use `invalid_repo_url` or `invalid_pull_request_url` (422) for malformed targets, `ref_not_found` and `pull_request_not_found` (404) for missing refs or PRs, and `comparison_unavailable` (409) when a comparison cannot be formed. The server uses pinned revisions for reads.

Limits for the PoC include 2,000 entries per folder, 100 changed files, 16,000 characters per patch, 256 KiB of displayed file content and a 1 MiB blob read ceiling. Large review request bodies return `payload_too_large` (413). Finalisation allows up to 300 transcript turns with up to 100,000 total message characters and may omit the summary by sending null. Code references use one-based inclusive lines in the returned file. A rename on the before side returns the old path in the reference.

## Realtime review tools

Declare function tools in the Realtime session configuration. Browser handlers call the review API endpoints through Next.js and return short results to the model.

| Tool          | Parameters                                  | Browser does                                                                | Returns to the agent                                                   |
| ------------- | ------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `list_files`  | `path` (string, optional)                   | `GET …/tree`                                                                | One entry per line (`dir/` or `file  size`), plus a partial-tree note. |
| `search_code` | `query` (string)                            | `GET …/search`                                                              | Up to 20 paths with a short fragment each.                             |
| `read_file`   | `path`, `start_line`, `end_line` (optional) | `GET …/file`, then slices                                                   | Numbered lines, at most 300 per call, with "file has N lines".         |
| `show_code`   | `path`, `start_line`, `end_line`            | Opens the file in the viewer, scrolls and highlights. Uses the cached read. | `"shown"` or an error message.                                         |

Tool errors are returned as short sentences ("That file doesn't exist at this commit"), never thrown, so the agent can recover in speech.

**Selection context** includes the file, revision and bounded line range. The frontend agent sends it as a text conversation item without automatically triggering a spoken response. Verify provider behaviour in live acceptance.

**Prompt guidance for the backend** (owned in `api/`): explain read-only scope; call `show_code` whenever pointing at specific code; say a brief natural phrase before slow tools; never read long code aloud, summarise it and show it instead; say paths conversationally ("the auth service file"); prefer `search_code` and `list_files` over guessing paths; keep answers short and invite follow-ups.

**Summary fields** are `overview`, `topics`, `suggestions` and `open_questions`. Validate them against `Summary`. The backend records code references independently of the model's summary.

Handle `end_review()` by running the same finalisation as the End button. `submit_review_summary` supplies the structured summary while ending. The browser then closes the provider socket and submits the transcript and optional summary to FastAPI.

**Change-review tools.** Add `list_changes()` to retrieve changed paths and `read_diff(path)` to retrieve a bounded patch. Extend `read_file` and `show_code` with optional `side` (default `head`). `show_code` can open the diff and highlight the requested side, then record the reference through Next.js. The agent calls `list_changes` first for questions about the patch, then uses the diff and surrounding pinned files to answer or move to the next change. Whole-repo mode keeps the original tool flow.

## Maintaining this file

Read the applicable AGENTS files and project context before editing. Update this handoff after meaningful work with the implementation state, verification, caveats and remaining work. Preserve other agents' current contributions and keep secrets, private configuration and transcripts out of the file.

On 2026-11-27, the GitHub sign-in and review handoffs were consolidated here and the root docs folder was removed. Shared links, frontend formatting, lint, typecheck, 46 tests and production build passed. This documentation change did not exercise the live OAuth or Realtime flows.

On 2026-11-28, eight retired interview-platform folders under the API integrations, routes and services were moved to the Recycle Bin after verifying that they contained only Python bytecode caches and subdirectories. Ruff, mypy and 29 backend tests passed. The 23 PostgreSQL tests were skipped because no test database URL was set.

On 2026-11-28, the API standardized business service names on the Service suffix. ReviewService now follows AuthService. Both receive dependencies through constructors and are passed directly to router factories. Ruff, mypy and all 52 backend tests passed, including the disposable PostgreSQL cases.

On 2026-11-28, FastAPI began registering the health, auth and reviews routers directly. Browser origin checks are attached to auth and reviews, and reviews also require a session. The OpenAPI document and sampled access responses matched before and after. Ruff, mypy and all 52 backend tests passed, including PostgreSQL. Frontend integration can continue with the same API contract.

On 2026-11-28, auth and review endpoint handlers moved from nested router functions to methods on AuthRoutes and ReviewRoutes. The route classes receive their services through constructors. The auth guard verifies the session once and exposes the identity for that request. OpenAPI and sampled access responses matched before and after. Ruff, mypy and all 52 backend tests passed, including PostgreSQL. The frontend can use the existing API contract.

On 2026-11-28, the auth and review route classes were replaced by module-level APIRouter instances and decorated endpoint functions, following health. Typed Depends parameters supply the per-app services from lifespan state. The reviews guard and handlers share the same request-cached identity dependency. OpenAPI and sampled access responses matched the previous version. Ruff, mypy, all 52 backend tests and a two-app service isolation check passed. Frontend integration uses the existing API contract.
