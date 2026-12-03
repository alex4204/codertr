# Review API contract (`/reviews`)

FastAPI implements this contract for repo, branch and pull request reviews. Next.js calls it through its server-side API client. Change this file only when the contract changes, and in the same commit as the code.

Browser endpoints require the signed-in session, return the shared envelope and send `Cache-Control: no-store`. Mutations require the browser-origin guard and `X-Requested-With: codertr-web`. Paths are relative to the repository root, use forward slashes and are validated.

## Objects

```text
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
  state: "ready" | "connecting" | "active" | "completed" | "interrupted" | "failed"
  created_at: datetime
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

TranscriptTurn { role: "agent" | "user" | "tool", message: string, time_in_call_seconds: number }

Summary {
  overview: string
  topics: string[]
  suggestions: string[]
  open_questions: string[]
}

FileDiscussed { path: string, side: "head" | "before", commit_sha: string,
                start_line: number, end_line: number, html_url: string }
```

## Endpoints

| Method and path                 | Request                                            | Success `data`                                                                                         | Notes                                                                                    |
| ------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `GET /reviews?limit=&offset=`   | `limit` 1–30 (default 10), `offset` (default 0)    | `{reviews: Review[], total, max_reviews}`                                                              | A page of the user's reviews, newest first. `total` counts every page.                   |
| `GET /reviews/readiness`        |                                                    | `{available, code}`                                                                                    | Checks ElevenLabs configuration.                                                         |
| `POST /reviews`                 | A create mode body                                 | `{review}`                                                                                             | 201. See create modes below.                                                             |
| `GET /reviews/{id}`             |                                                    | `{review}`                                                                                             |                                                                                          |
| `DELETE /reviews/{id}`          |                                                    | `{review_id}`                                                                                          | Deletes the review with its call, transcript, summary and references. Not during a call. |
| `POST /reviews/{id}/start`      |                                                    | `{review, realtime: {client_secret, expires_at, model, websocket_url, session}, max_duration_seconds}` | One start per review. Treat the client secret as a credential.                           |
| `POST /reviews/{id}/connected`  |                                                    | `{review}`                                                                                             |                                                                                          |
| `POST /reviews/{id}/end`        | `{outcome, transcript}`                            | `{review}`                                                                                             | Finalise once. See the end request below.                                                |
| `GET /reviews/{id}/tree?path=`  | `path` optional (root by default)                  | `{entries: TreeEntry[], truncated}`                                                                    | Direct children of `path`. `truncated` also covers the app's folder cap.                 |
| `GET /reviews/{id}/file?path=`  | `path` required, `side=head` (default) or `before` | `{file: File}`                                                                                         | Binary files return `binary_file`. `before` reads the merge base, old path.              |
| `GET /reviews/{id}/search?q=`   | `q` required, 1–200 chars                          | `{matches: SearchMatch[]}`                                                                             | At most 20 matches. See the search caveat.                                               |
| `GET /reviews/{id}/changes`     | PR or branch review                                | `{changes, truncated}`                                                                                 | Each change has `path`, nullable `previous_path`, `status`, `additions`, `deletions`.    |
| `GET /reviews/{id}/diff?path=`  | `path` from the changes list                       | `{change, patch, patch_status}`                                                                        | `patch` is unified diff text or null. Status: `available`, `truncated`, `unavailable`.   |
| `POST /reviews/{id}/references` | `{path, side, start_line, end_line}`               | `{reference}`                                                                                          | After a successful viewer highlight. Server generates the pinned URL.                    |
| `GET /reviews/{id}/results`     |                                                    | `{review_id, state, transcript, summary, summary_status, files_discussed: FileDiscussed[], final}`     | Pending is success. `summary_status`: `pending`, `available`, `unavailable`.             |

Reviews never expire. A review, with its call, transcript, summary and references, stays until its owner deletes it.

## Create modes

`POST /reviews` resolves and pins the target on GitHub, then saves the review. Each request creates a new review, so disable the submit button while one is pending. Each user keeps at most `max_reviews` (30) reviews; creating one more returns `review_limit_reached` before any GitHub call, and deleting a review makes room. It takes one of:

```text
{ mode: "repo", repo_url }
{ mode: "branch", repo_url, head_branch, base_branch? }
{ mode: "pull_request", pull_request_url }
```

- Repo mode pins the default branch.
- Branch mode accepts exact branch names, including slashes, and defaults the base to the default branch.
- PR mode resolves `/owner/repo/pull/{number}` and uses GitHub's base and head, including a fork head the user can read.
- `repo_url` is the repository root with an optional `.git` suffix. Branches use separate fields so no URL suffix is silently ignored.

`repo` is the target repository, and `repo.commit_sha` is the commit browsed by default. `review.target` holds `mode`, a `head` revision, `base` and `merge_base` revisions for comparisons and `pull_request_number` for PR mode. A revision has `repo_full_name` and `commit_sha`. The base records the target branch tip; the merge base is the before side of the diff. All revisions are pinned at creation and used for every read. Every repository served, including fork heads, is checked with the user's GitHub App token on each read: public repositories, and private ones with the app installed that the user can read. Anything else returns `repo_not_found`, so existence is not leaked.

**Private code leaves GitHub.** For a private repository, the pinned comparison (including patches) is stored in PostgreSQL until the owner deletes the review, transcripts and summaries may quote code, and the reviewer reads files through tools, so code is sent to ElevenLabs during a call.

## Realtime start and end

FastAPI builds the Realtime instructions from bounded, pinned repo or comparison metadata and a repository map read at the pinned head when `start` is called: the top-level listing, the `src`, `app` and `lib` folders, the changed files, and the start of the README and project manifest. Each part is best effort, and the map is skipped if GitHub takes over 6 seconds. The model reads anything else through tools. The start response carries `realtime.client_secret`, Unix-second `realtime.expires_at`, `realtime.model`, `realtime.websocket_url`, `realtime.session` and the call duration. `session` is the session the credential was minted with, in the provider's snake_case wire shape: `type`, `model`, `instructions`, `tools` (`[{type: "function", name, description, parameters}]` with JSON Schema parameters), `output_modalities`, `max_duration_seconds` and `audio` (`input.format`, `input.transcription`, `input.turn_detection`, `output.format`, `output.voice`). The browser client resends its session on connect, so build that from `realtime.session` unchanged; otherwise it replaces FastAPI's instructions and tools. ElevenLabs transcription takes only `language` (`"en"`), not a transcription model, so do not let the client add its OpenAI default model. `session.audio.output.voice` is the user's chosen voice from the [user settings contract](../user/AGENTS.md). The provider credential expiry is separate from the review and call deadlines. Call `connected` only after the provider connects. Never retry start automatically.

The browser ends a call by submitting `{outcome: "completed" | "interrupted", transcript: TranscriptTurn[]}` to `POST /reviews/{id}/end`.

- For an explicit end, the browser stops the microphone, closes the audio connection and submits straight away. A `summary` field is still accepted and ignored, so older browsers keep working.
- `tool` turns are the browser's short past-tense labels for the reviewer's tool calls, such as "Read src/app.ts", kept in order with the spoken turns. They count toward the transcript limits and come back unchanged in results. Anything that treats the transcript as speech skips them.
- The API writes the summary, after `end`, from the saved transcript. Only a `completed` call with at least one user turn and 200 characters of speech gets one; it is then `summary_status: "pending"` and `final` stays false until it settles as `available`, or `unavailable` after two failed attempts. Interrupted calls, short calls and calls that never reach `end` are `unavailable` at once. Poll `results` until `final`; a summary usually takes a few seconds.
- The summary model sees only the spoken turns, the review's repository and target, and the code shown. It treats them as data. See [Summaries](#summaries).
- A drop before submission leaves the server-recorded references, and the review becomes interrupted when its deadline passes.
- The call's outcome and transcript are terminal after the first accepted finalisation. They are browser-submitted call data without provider attestation.

### Summaries

`SummaryService` writes them with an LLM through Pydantic AI, so the provider is configuration: `LLM_MODEL` (`anthropic:claude-haiku-5-5` by default) and that provider's key, `ANTHROPIC_API_KEY`. Without the key, every summary is `unavailable`. Writing starts as a background task once `end` has responded. Summaries still pending when the API stops are written when it next starts.

## References

Comparisons use the same immutable revisions for the changes list and patches. A missing patch can come from binary files or upstream limits; partial reads are exposed in responses and shown as a coverage note. Each reference is validated against its pinned file and line range. Removed lines link to the before revision and added lines to the head. `files_discussed` returns the deduplicated references, so results link to what the viewer showed.

## Limits

- 2,000 entries per folder, 100 changed files, 16,000 characters per patch.
- 256 KiB of displayed file content, 1 MiB blob read ceiling.
- Request bodies over 1 MiB return `payload_too_large` (413).
- Finalisation allows 300 transcript turns and 100,000 total message characters.
- References use one-based inclusive lines in the returned file. A before-side rename returns the old path.

Search caveat: GitHub code search indexes default branches only and allows about 10 requests a minute. Results may not match the pinned SHA; that is acceptable for v1. Throttling returns `github_rate_limited` with `Retry-After`.

## Error codes

- **Access and integrations:** `unauthenticated`, `integration_unavailable`, `github_unavailable`, `github_rate_limited` (with `Retry-After`), `connection_failed`, `storage_unavailable` (503, the database is unavailable).
- **Targets:** `invalid_repo_url` and `invalid_pull_request_url` (422), `repo_not_found` (also for private repos, so existence is not leaked), `ref_not_found` and `pull_request_not_found` (404), `comparison_unavailable` (409).
- **Reads and payloads:** `invalid_path`, `path_not_found`, `binary_file`, `file_too_large`, `tree_incomplete`, `invalid_line_range`, `payload_too_large`.
- **Reviews and calls:**

| Code                       | Status                 | When                                                                                   | Web app                                                                       |
| -------------------------- | ---------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `review_not_found`         | 404                    | The review does not exist or belongs to someone else.                                  | Show not found.                                                               |
| `review_limit_reached`     | 409                    | `POST /reviews` when the user already has `max_reviews` reviews.                       | Say the limit is reached and offer to delete a review.                        |
| `capacity_exceeded`        | 429, `Retry-After: 60` | `start` when every call slot is in use.                                                | Say the service is busy. Never retry start automatically.                     |
| `daily_budget_reached`     | 429, `Retry-After`     | `start` when a full-length call would pass today's voice time across all users.        | Say voice reviews are used up until tomorrow (UTC). The review stays `ready`. |
| `review_in_progress`       | 409                    | `DELETE` while the call is `connecting` or `active`.                                   | End the call first, or wait until it reads as `interrupted`.                  |
| `review_already_started`   | 409                    | `start` on a review whose call has already started.                                    | Reload the review and route by its `state`.                                   |
| `review_not_started`       | 409                    | `connected` or `end` before `start`.                                                   | Reload the review and route by its `state`.                                   |
| `review_ended`             | 409                    | `connected` or a new reference after the call ended. `end` returns the review instead. | Show the results page.                                                        |
| `connection_window_closed` | 409                    | `connected` after the connection deadline from `start` passed.                         | Close the provider socket, submit `end` as `interrupted`, show results.       |
| `highlight_limit_reached`  | 409                    | The review already has 100 distinct references.                                        | Keep showing the code; stop recording references for this review.             |

Missing summaries are a result status, not an error.

## Realtime review tools

Function tools are declared in the Realtime session configuration. Browser handlers call the review endpoints through Next.js and return short results to the model.

| Tool           | Parameters                                          | Browser does                                                          | Returns to the agent                                                   |
| -------------- | --------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `list_files`   | `path` (optional)                                   | `GET …/tree`                                                          | One entry per line (`dir/` or `file  size`), plus a partial-tree note. |
| `search_code`  | `query`                                             | `GET …/search`                                                        | Up to 20 paths with a short fragment each.                             |
| `read_file`    | `path`, `start_line`, `end_line`, `side` (optional) | `GET …/file`, slices, and opens the file at those lines in the viewer | Numbered lines, at most 300 per call, with "file has N lines".         |
| `show_code`    | `path`, `start_line`, `end_line`, `side` (optional) | Opens the file or diff, scrolls, highlights and records a reference   | `"shown"` or an error message.                                         |
| `list_changes` |                                                     | `GET …/changes`                                                       | Changed paths, for PR and branch reviews.                              |
| `read_diff`    | `path`                                              | `GET …/diff`, and opens that file's changes in the viewer             | A bounded patch.                                                       |

- Tool errors come back as short sentences ("That file doesn't exist at this commit"), never thrown, so the agent can recover in speech.
- Selection context (file, revision, bounded line range) is sent as a text conversation item without triggering a spoken response.
- For change reviews the agent calls `list_changes` first, then uses diffs and surrounding pinned files. Repo mode keeps the original tool flow.
- `end_review()` runs the same finalisation as the End button.
- The prompt lives in `api/app/services/voice/`, explained in its [AGENTS.md](../../services/voice/AGENTS.md): read-only scope; show specific code with `show_code` as the reviewer starts talking about it, unprompted, and again when moving on, including back to a file read earlier (the viewer also opens each file the reviewer reads, without highlighting or recording a reference), but answer general questions from the map without showing code; find files from the map and `list_files`, with `search_code` as a last resort; answer directly without narrating steps, naming tools or mentioning the instructions; summarise code instead of reading it aloud, say paths conversationally and keep answers short.
