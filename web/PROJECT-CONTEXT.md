# Project context

What's specific to this project: the Next.js frontend of CodeRTR, a hands-free code review tool for public GitHub repositories, branches and pull requests. These rules add to [`CODING-STANDARDS.md`](./CODING-STANDARDS.md), which applies everywhere. Repository-wide rules (the API envelope, scope, British English, the shared context file) are in the root [`../AGENTS.md`](../AGENTS.md).

## Product and boundaries

- A proof of concept: choose a public repo, branch or pull request, talk it through with a voice reviewer that reads the code and shows the lines it means, then see a summary. Read-only: it never writes to GitHub. Keep changes focused on that flow. See the [review API contract](../api/app/routes/reviews/AGENTS.md).
- **FastAPI owns business logic** and every external integration (GitHub, ElevenLabs). Next.js owns the browser experience. Never duplicate an API rule in the frontend (URL and branch rules, limits, ownership, the review lifecycle); call the API and show what it says.
- The browser never calls FastAPI directly. Next.js server code calls it and forwards the visitor's session cookie.

## Stack

Next.js 16 (App Router, Turbopack, Cache Components off), React 19, TypeScript strict, Tailwind 4, shadcn `aria-vega` (React Aria) components, **Heroicons** (`@heroicons/react/24/outline`; never Lucide or another icon set, and brand logos Heroicons lacks go in `src/components/icons/`), `next-themes`, Zod 4, Vitest with React Testing Library. Managed with pnpm; dev server on port 3000.

## Layout

These add to the layout in the coding standards.

| Path                              | What belongs there                                                                                                                                                                                                                                                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(site)/`                 | Pages with the site shell. Its `layout.tsx` owns the navigation, skip link, content width and footer; pages never duplicate it. See Page width below.                                                                                                                                                                             |
| `src/app/(auth)/`                 | Sign-in, standing alone (logo and form, no navigation). `actions.ts` holds the sign-in and sign-out actions.                                                                                                                                                                                                                      |
| `src/app/(site)/reviews/`         | The list (`(list)/`, the signed-in home at `/reviews`), setup (`new/`) and a review (`[id]/`), sharing one `actions.ts`. The `(list)` group keeps the list's chrome off the review pages.                                                                                                                                         |
| `src/proxy.ts`                    | Optimistic sign-in redirect (cookie presence only). See Authentication.                                                                                                                                                                                                                                                           |
| `src/components/auth/`            | GitHub sign-in card and account button.                                                                                                                                                                                                                                                                                           |
| `src/components/icons/`           | Icons Heroicons doesn't have, such as brand logos, one per file. See its `AGENTS.md`.                                                                                                                                                                                                                                             |
| `src/components/reviews/`         | Review list, new-review form, microphone check, overview, voice orb, transcript and the landing page's review-room preview; the room in `room/`.                                                                                                                                                                                  |
| `src/components/viewer/`          | The code viewer: file tree, changed files, tabs, file and diff documents, selection bar. The room owns its state (`hooks/use-viewer.ts`) and passes it in.                                                                                                                                                                        |
| `src/components/reviews/results/` | The results page: header, summary, code discussed (links to GitHub at the pinned commit) and the outcome that polls until final, laid out like a pull request page.                                                                                                                                                               |
| `src/components/reviews/room/`    | The review room: two same-size participant tiles (the reviewer's orb and the user's avatar), the code viewer and always-on captions, with the call controls beside the review's menu in the overview card at the top. Side by side for now (`roomLayout`); code-focus and call-focus layouts remain supported for a later picker. |
| `src/components/navigation/`      | The navigation bar and its tools (theme toggle).                                                                                                                                                                                                                                                                                  |
| `src/components/providers/`       | Theme provider and the React Aria router provider (so React Aria links navigate client-side).                                                                                                                                                                                                                                     |
| `src/services/api/api.ts`         | `apiFetch`, the one FastAPI client. See below.                                                                                                                                                                                                                                                                                    |
| `src/services/<feature>/`         | One file of endpoint functions per API feature (`auth`, `reviews`), plus that feature's server helpers (`auth/session.ts`).                                                                                                                                                                                                       |
| `src/lib/utils/<area>/`           | Helpers and static options for one area (`auth`, `reviews`).                                                                                                                                                                                                                                                                      |
| `tests/`                          | Vitest tests (`*.test.ts`), `setup.ts` (mocks `server-only` and `next/headers`) and `request-context.ts` (the fake request those mocks read).                                                                                                                                                                                     |

### Page width

- Main pages (the reviews list, a review's room and its results) use the full content width the site layout gives them; they never add their own `max-w-*`.
- Form pages (new review, sign-in) are narrow and centred: `max-w-2xl` in the site shell, `max-w-md` for sign-in.
- Long content scrolls with the page rather than inside a fixed-height panel. Side panels beside it are shorter by design and stick in view (`lg:sticky lg:top-6`), as on the results page.

## The API client and services

- `apiFetch<T>(path, { query, json, ...fetchOptions })` resolves the path against `API_BASE_URL` (server-only, default `http://127.0.0.1:8080`), applies a 15-second timeout, sets `Accept` (and `Content-Type` for `json` bodies) and passes every other fetch option through. Do not call `fetch` for FastAPI anywhere else.
- It **never throws**: it always resolves to the `{ success, data, error }` envelope. Network failures (`network_error`) and malformed responses (`invalid_response`) come back in that shape with user-safe messages, and a `Retry-After` header is added to the error as `retryAfter` (seconds). Callers branch on `error.code`, never on the message. Pages show failures inline with `ErrorAlert`; actions return the message.
- It owns the auth plumbing so callers never do: it forwards only the FastAPI session and sign-in attempt cookies, sends the visitor's IP as `X-Forwarded-For` (the last entry Next.js has, since earlier ones can be forged; FastAPI's per-visitor limits need it and trust it only from `TRUSTED_PROXY_IPS`), adds the incoming browser `Origin` and `X-Requested-With: codertr-web` to mutations, and, only for calls that pass `relayCookies: true` (sign-in start, the GitHub callback and sign-out), relays cookies FastAPI sets or clears back to the browser. Never relay on other calls: Next.js throws if a page render sets a cookie. Never log, return or expose the cookie value.
- Service functions have domain names (`listReviews`, `getReviewById`, `listRepositories`). Each names its endpoint, method, query or body and cache options, and returns the `apiFetch` result, with no other plumbing and no JSX, titles or view models. Only add operations backed by a real endpoint and a current consumer; never implement a detail lookup by fetching and searching a collection.
- Successful data uses named fields (`data.reviews`, `data.review`), matching the API's envelope rules.

## Authentication

- FastAPI owns GitHub sign-in and HttpOnly cookie sessions; see the [GitHub sign-in contract](../api/app/routes/auth/AGENTS.md). `signInWithGithubAction` calls `POST /auth/github/start`, relays the five-minute attempt cookie and redirects only to `https://github.com`. `src/app/auth/github/callback/route.ts` (public in the proxy) posts GitHub's `state` with `code` or `error: "access_denied"` to FastAPI, with `APP_ORIGIN` as the Origin because GitHub's redirect carries none. It answers with a no-store, no-referrer page that meta-refreshes to `/reviews`, so the SameSite=Strict session cookie is sent on the first signed-in request; a redirect would keep the navigation cross-site. Failures go to `/login?error=<code>`, which only ever shows fixed messages from `lib/utils/auth/sign-in-errors.ts`. Never retry a callback: the state is single use.
- Show `github_login` where the user is named.
- `src/proxy.ts` only checks that a session cookie exists, because it also runs for prefetches. Pages that need an account call `verifySession()` from `services/auth/session.ts`, which asks FastAPI and redirects a missing, expired or revoked session to `/login`; an outage falls through to the page's own error, never a redirect loop. Display-only reads (navigation, landing and login redirects) use `getUser()`. Both share one cached `GET /auth/session` per render.
- Layouts are not re-run on client navigation, so a layout's session read is for display only, never an access check.
- Mutations go through Server Actions, which get Next.js's built-in Origin check. A Route Handler that calls FastAPI must check `Origin` itself. Never widen `serverActions.allowedOrigins`.
- The rate-limit countdown on sign-in comes from `Retry-After`, never hardcoded.

## Reviews

- Reviews belong to the signed-in user; FastAPI checks ownership on every call, so the frontend sends nothing but the session cookie. Each create request makes a new review, so the submit button is disabled while one is pending. Reviews are kept until their owner deletes them: `ReviewMenu` (the ⋯ menu on the room and results pages) confirms, calls `deleteReviewAction` and returns to the list; FastAPI refuses during a call. A user keeps at most `max_reviews` (30). The list reads `?page=` and `?per_page=` (10, 20 or 30; `reviewListParamsSchema`), shows how many are used with the New review button (disabled when full), offers page sizes and links once there are more than 10, and sends a page past the end to the last page. `/reviews/new` shows `ReviewLimitNotice` instead of the form when full, and the form links to the list on `review_limit_reached`.
- Three modes, one form: whole repo (`repo_url`), branch (`repo_url`, `head_branch`, optional `base_branch`) and pull request (`pull_request_url`). The API pins every revision at creation and owns all URL and branch rules.
- The form takes its target from "My repositories" (a repository dropdown, from the [repository picker contract](../api/app/routes/github/AGENTS.md)) or "Any public repository" (a pasted link). The page lists the user's repositories on the server. A pasted link is checked once typing pauses through `src/app/api/github/resolve/route.ts`; the web never parses GitHub links. Either way, `RepositoryTargetFields` then shows the same fields for the chosen repository: its branches and open pull requests load in the browser through `src/app/api/github/repos/[owner]/[repo]/[list]/route.ts`, read once each with `use()` from `githubChoices()`. In a pull request review a pull request link is used as it is (labelled when closed or merged). Show `install_url` when a repository is missing, and `PrivateCodeNotice` for a private repository.
- Branch and pull request dropdowns hold the first 100. When that was `truncated`, `useSelectSearch` sends the typed text as `?query=` after a pause and shows the API's ranked matches; the chosen option always stays listed so the dropdown can show it.
- One tab panel serves every review type and the form holds the picked repository and the pasted link, so switching type keeps them. A branch review of a repository with only its default branch, or a pull request review of one with no open pull requests, shows only `UnavailableModeNotice` in place of the fields. Continue stays disabled until there is a repository and while the type can't be used on it (`hooks/use-unavailable-mode.ts`, rules in `lib/utils/github/mode-availability.ts`). The API still validates every target.
- Starting a review issues a paid Realtime session: never call it automatically or retry it. On end, navigation, disconnect or failure, close the provider socket and release the microphone.
- The microphone check is local only and must never start a cloud call; it always releases its tracks.
- The browser reaches a review's endpoints (viewer reads, agent tools, the call's writes, results polling) through one Route Handler, `src/app/api/reviews/[id]/[...path]/route.ts`. It forwards only the endpoints `reviewReadEndpointSchema` (by GET) and `reviewWriteEndpointSchema` (by POST) list, refuses writes whose `Origin` isn't `APP_ORIGIN`, and returns FastAPI's envelope with its status and `Retry-After`. It is a Route Handler rather than server actions because those run one at a time. The proxy lets `/api/` through so a signed-out fetch gets FastAPI's `unauthenticated` instead of a redirect. Add an endpoint to those schemas rather than adding another handler. Route Handlers answer with `services/api/route-response.ts`, and the browser calls them with `lib/utils/browser-fetch.ts`. The browser never calls FastAPI directly.

## Code viewer

- Reads go through `lib/utils/reviews/review-client.ts` (the browser's calls to the review Route Handler) and `review-reads.ts`, which keeps each successful file, folder, change list and diff for the page's lifetime: every revision is pinned, so they never change. The viewer and the reviewer's tools share one `reviewReads`, so a file the reviewer read opens instantly. Searches aren't kept. This is the app's one use of client-side fetch: the room reads code on demand during a live call.
- Highlighting is Shiki's core with the JavaScript regex engine, loaded on first use, with languages loaded per file (`lib/utils/viewer/highlighter.ts`). Each token carries its GitHub light and dark colours as CSS variables and the theme picks one, so a theme switch doesn't re-highlight. These syntax colours are the one exception to theme tokens.
- Files and diffs render in the `code-block` primitive. The reviewer's highlight is tinted and scrolled into view; the user selects lines by selecting code as usual, and the viewer reports the line range (head lines when a diff selection touches any, otherwise before lines).
- Components read documents with React's `use()` inside `Suspense`, from `lib/utils/viewer/viewer-documents.ts`, which reads and highlights each file, diff, folder and change list once per room and keeps the promise, failures included, so every render gets the same one.
- Show partial coverage (a folder listed in part, a file or diff cut short, a missing diff) with `ViewerNotice`.

## Review call

- The call follows ElevenLabs' Next.js example for its standalone Realtime API: `@openai/agents-realtime` (`RealtimeAgent`, `RealtimeSession`, `OpenAIRealtimeWebSocket`) connects with FastAPI's short-lived client secret, and `wavtools` records 24 kHz PCM16 and plays the reviewer back. Don't hand-roll audio or the WebSocket protocol.
- The SDK sends its own session.update on connect, so the agent and session config are built from `realtime.session` in the `start` response (FastAPI's instructions, tools, audio formats, turn detection and voice): `lib/utils/realtime/review-session.ts`. The prompt and tool definitions stay in the API.
- `hooks/use-review-call.ts` wires the call to React; its steps (following the session, connecting in time, asking for the summary, ending on page close) are in `lib/utils/realtime/review-call.ts`. Start only on the user's press, never retried. End asks for `submit_review_summary`, waits up to ten seconds, closes, then posts `end` and opens the results.
- Tool handlers (`lib/utils/realtime/review-tools.ts`) validate the model's arguments with Zod, read through the shared cache, and answer in short sentences; they never throw. `show_code` opens the diff when it shows the lines, otherwise the file, and records the reference until the review's limit.
- `/reviews/[id]/results` renders the server's results, then `hooks/use-review-results.ts` checks again every three seconds until `final`. Ended reviews open there instead of the room. Selections reach the reviewer as system notes without asking for a reply. The automatic layout follows the reviewer: code focus for 45 seconds after a code tool, side by side while code is open, call focus otherwise; a chosen layout is remembered in localStorage.

## Look

Theme tokens are in `src/app/globals.css` (neutral base colour, CSS variables). Inter for text and Geist Mono for code. Light and dark themes via `next-themes`, class-based, stored in localStorage under `codertr-theme`; the toggle is in the navigation on mobile and desktop.

## Components

- The complete shadcn `aria-vega` collection is checked in, including unused components; keep that inventory. Adapt generated updates to these conventions (named exports, arrow functions, file layout, Heroicons) instead of overwriting local files. shadcn has no Heroicons option, so replace generated icon imports by hand.
- Import `cn` from the `cn` package.
- Keep `hooks/use-mobile.ts`: the sidebar uses it. It must use a subscribed media-query snapshot, not state set inside an effect.
- `Button` and `LinkButton` own their cursor behaviour (pointer when enabled, default when disabled, including React Aria disabled states).
- Dropdowns use the React Aria `Select` (`ui/select/`), whose popover is styled like the rest of the app; `NativeSelect` opens the operating system's own list, which can't be styled. Long lists use `SearchableSelectField`, which adds a search box that filters as you type. A choice between a few options that should stand out uses `RadioGroup` with `RadioCard`.

## Tests

`pnpm test` runs Vitest on `tests/**/*.test.ts` with `@/` resolving to `src/`. Mock `fetch` with `vi.stubGlobal`; arrange the visitor's cookies and headers through `tests/request-context.ts`. Never call the real API.

## Environment

`API_BASE_URL` in `.env.local` (see `.env.example`). Browse via `http://localhost:3000`, not `127.0.0.1`: FastAPI's `CORS_ORIGINS` must match the browser's origin exactly. No secrets live in the web project.

## Copy

British English ("summarise", "colour"). The product is CodeRTR (a working name); the voice is "the reviewer". Refer to people without guessing their pronouns.
