# CodeRTR web

The Next.js frontend of [CodeRTR](../README.md), a voice reviewer for GitHub repositories, branches and pull requests. It owns the browser experience: picking what to review, the call itself, the code viewer the reviewer drives, and the results. Every rule, every credential and every call to GitHub belong to the [API](../api/README.md). This app asks and shows what it's told.

This README explains how it's put together and why, then how to run it.

## Stack

| Area      | Choice                                                                       |
| --------- | ---------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript in strict mode      |
| UI        | Tailwind CSS 4, shadcn `aria-vega` components built on React Aria, Heroicons |
| Voice     | `@openai/agents-realtime` against ElevenLabs Realtime, `wavtools` for audio  |
| Code      | Shiki, with the JavaScript regex engine, loaded on first use                 |
| Data      | Zod 4 for every form, route parameter and tool argument                      |
| Extras    | `next-themes`, Sonner toasts, Howler for voice samples                       |
| Tooling   | pnpm, ESLint, Prettier, Vitest with React Testing Library                    |

## Architecture

The browser never calls FastAPI. The Next.js server does, forwarding the visitor's session cookie, so FastAPI is never exposed to the browser and no secret ever lives in this project.

```mermaid
flowchart LR
    browser(["Browser"])

    subgraph next["Next.js server"]
        proxy["proxy.ts<br/>cookie present?"]
        pages["Server components"]
        actions["Server actions<br/>sign-in, create, delete"]
        handlers["Route handlers<br/>code reads, tools, call writes"]
        client["apiFetch<br/>the one FastAPI client"]
    end

    api["FastAPI"]
    eleven["ElevenLabs"]

    browser --> proxy --> pages
    browser --> actions
    browser --> handlers
    pages --> client
    actions --> client
    handlers --> client
    client -->|"session cookie, visitor IP,<br/>Origin on changes"| api
    browser <-->|"call audio"| eleven
```

- **Pages read on the server.** Server components call service functions such as `listReviews` and `getReviewById`, which each name one endpoint and return its result.
- **Changes go through server actions,** which get Next.js's built-in origin check.
- **The live call uses one route handler.** During a call, the viewer and the reviewer's tools read code on demand, faster than server actions allow, since those run one at a time. [`api/reviews/[id]/[...path]`](src/app/api/reviews/[id]/[...path]/route.ts) forwards only an allowlist of review endpoints, checks the `Origin` of every write and passes FastAPI's answer back unchanged.

## Decisions and why

### One client for the API, and it never throws

Everything that talks to FastAPI goes through `apiFetch` in [`services/api/api.ts`](src/services/api/api.ts). It always resolves to the API's `{success, data, error}` envelope, even when the network fails, a request times out after 15 seconds, or the response isn't JSON. Callers branch on `error.code`, never on a message or an exception, and a `Retry-After` header arrives as seconds so the page can count down.

It also does all the security plumbing, so no caller can forget it:

- It forwards only the session and sign-in cookies, never the rest of the visitor's cookies, and never logs or returns them.
- It sends the visitor's IP in `X-Forwarded-For`, taking only the last address Next.js saw, since earlier ones can be forged. FastAPI's sign-in rate limit trusts that header only from this server.
- It adds the browser's `Origin` and `X-Requested-With: codertr-web` to changes, which FastAPI requires.
- It relays cookies FastAPI sets back to the browser only for sign-in and sign-out. Anywhere else, a page render that set a cookie would be a bug.

### Sign-in without a single secret

FastAPI does the whole OAuth exchange. This app starts it, carries GitHub's callback back to the API, and never sees a token.

- **The callback lands on a page, not a redirect.** The session cookie is SameSite=Strict, and a redirect would keep GitHub's cross-site navigation going, so the browser wouldn't send the cookie on the first signed-in request. The callback answers with a small no-store page that moves on to `/reviews`.
- **The proxy is a hint, not a check.** [`proxy.ts`](src/proxy.ts) sends visitors without a session cookie to `/login`. Because it runs for prefetches too, it only checks that the cookie exists. Pages that need an account call `verifySession()`, which asks FastAPI. An API outage shows the page's own error instead of looping back to sign-in.
- **Sign-in errors show fixed messages.** `/login?error=` maps known codes to text, so a crafted link can't put words on the page.

### Picking what to review

`/reviews/new` reviews a whole repository, a branch compared with another, or a pull request. The target comes from a dropdown of the user's repositories, or from any public repository by link.

- **The frontend never parses a GitHub link.** A pasted link is sent to the API to resolve once typing pauses. URL rules, branch rules and access all live in one place.
- **Dropdowns search on the server when the list is long.** Branch and pull request dropdowns show the first 100. When there are more, the typed text is sent to the API, which ranks matches across all of them.
- **Modes that can't work are explained, not hidden.** A branch review of a repository with only one branch, or a pull request review with none open, shows why instead of the fields.
- **A microphone check runs first,** locally, before anything costs money.
- **Private code gets a notice** saying where it will go: stored with the review and read by the voice provider during the call.

### The review room

The room has the call on one side and the code viewer on the other, with live captions underneath.

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant R as Room
    participant N as Next.js
    participant E as ElevenLabs

    U->>R: Start call
    R->>N: start, once, never retried
    N-->>R: Credential and session from FastAPI
    R->>E: Connect with the session unchanged
    R->>N: connected
    E->>R: read_file(src/auth.ts, 1, 80)
    R->>N: Read the pinned file
    R-->>U: Open it in the viewer
    R-->>E: Numbered lines
    E->>R: show_code(src/auth.ts, 31, 44)
    R-->>U: Scroll to and highlight the lines
    R->>N: Record the reference
    U->>R: End call
    R->>N: end, with the transcript
    R-->>U: Open the results
```

- **The session comes from the API, unchanged.** The SDK sends its own session settings on connect. The room builds them from the `session` FastAPI minted, so the API's instructions, tools and voice can't be replaced or lost. ElevenLabs takes no transcription model, so the SDK's OpenAI default is removed.
- **Starting costs money, so it's never automatic.** A call starts only when the user presses the button, and a failed start is never retried. Ending, leaving, a dropped connection or an error always closes the socket and releases the microphone.
- **Tools never throw.** Each handler in [`review-tools.ts`](src/lib/utils/realtime/review-tools.ts) checks the model's arguments with Zod and answers in a short sentence, even on failure ("That file doesn't exist at this commit"), so the reviewer can recover out loud.
- **The viewer follows the reviewer.** Reading a file opens it; `show_code` scrolls to the exact lines and highlights them. The room is side by side for now. An automatic layout, which switches to code focus while the reviewer is using code, is built and ready for a layout picker.
- **Captions show what's happening.** The reviewer's words appear as it speaks, with each lookup in place: "Reading src/app.ts…" with a spinner, then "Read src/app.ts" with a tick. The reviewer doesn't have to narrate its steps.
- **A stalled reviewer gets nudged.** Real calls showed the model sometimes stopping after a tool result. If no reply starts within 5 seconds, with no lookups running and the user silent, the room asks for one, once. A reply the SDK never closed is cancelled first, which releases it.
- **Ending lets the reviewer finish its sentence,** for up to 15 seconds, then submits the transcript, including the tool turns, and opens the results.

### The code viewer

The viewer has a file tree, the changed files for a branch or pull request, tabs, and file and diff views, highlighted like GitHub.

- **Every read is kept for the page's lifetime.** Commits are pinned, so a file never changes. The viewer and the reviewer's tools share one cache, so a file the reviewer has just read opens instantly when the user clicks it.
- **Rendering suspends on promises.** Each file, diff and folder is read and highlighted once, and components read it with React's `use()` inside `Suspense`. Every render gets the same promise, failures included.
- **Highlighting loads only what it needs.** Shiki's core and each language load on first use. Each token carries its light and dark colours as CSS variables, so switching theme doesn't re-highlight anything.
- **Selections reach the reviewer.** Selecting lines sends their file, revision and range to the reviewer as context, without making it speak.
- **Partial results say so.** A folder listed in part, a file cut short or a diff GitHub wouldn't give shows a note instead of pretending to be complete.

### Results

`/reviews/[id]/results` is laid out like a pull request page: the summary, the code discussed with links to GitHub at the pinned commits, and the transcript. The API writes the summary after the call, so the page renders what the server has, then checks every three seconds until the results are final.

### UI rules that are enforced

- **Accessible components only.** The full shadcn `aria-vega` collection, built on React Aria, is checked in. ESLint flags raw links, buttons and form fields outside the component folder.
- **Themes.** Light and dark through `next-themes`, applied before hydration so there's no flash. The choice is kept in `localStorage`, and first visits follow the system setting.
- **Conventions.** Named exports at the end of each file, arrow functions, types and helpers outside components, and Zod schemas over hand-written checks. The full list is in [`CODING-STANDARDS.md`](CODING-STANDARDS.md), with this app's specifics in [`PROJECT-CONTEXT.md`](PROJECT-CONTEXT.md).

## Running locally

Start PostgreSQL and the API first (see the [API README](../api/README.md#local-setup)). Then, from `web/`:

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev                        # http://localhost:3000
```

Browse to `http://localhost:3000`, not `127.0.0.1`: the API checks the origin of every change against its `CORS_ORIGINS`. On Windows, PowerShell uses `Copy-Item` in place of `cp`.

| Script              | Does                                        |
| ------------------- | ------------------------------------------- |
| `pnpm dev`          | Development server on port 3000             |
| `pnpm build`        | Production build                            |
| `pnpm start`        | Serves the production build on port 3000    |
| `pnpm lint`         | ESLint, including the component rules       |
| `pnpm typecheck`    | Route types, then `tsc --noEmit`            |
| `pnpm test`         | Vitest                                      |
| `pnpm format`       | Prettier, which also sorts Tailwind classes |
| `pnpm format:check` | Prettier, checking only                     |

### Environment variables

Both are read on the server only. There are no secrets here.

| Variable       | Default                 | Purpose                                                                           |
| -------------- | ----------------------- | --------------------------------------------------------------------------------- |
| `API_BASE_URL` | `http://127.0.0.1:8080` | Where the Next.js server reaches FastAPI                                          |
| `APP_ORIGIN`   | `http://localhost:3000` | This app's origin. Sent as the callback's `Origin`, and must be in `CORS_ORIGINS` |

## Tests

Vitest runs `tests/**/*.test.ts`, with `fetch` mocked and the visitor's cookies and headers set up through `tests/request-context.ts`. Nothing calls the real API, GitHub or ElevenLabs. The tests cover:

- the API client: errors, network failures, timeouts, non-JSON responses, cookie forwarding and relay, and `Retry-After`;
- sign-in, the GitHub callback, sign-out and the proxy;
- review creation, the picker's search, and the review route handler's allowlist and origin check;
- the reviewer's tools, their activity labels, start errors and the stalled-reply nudge;
- the viewer's diff parsing, line ranges and selections;
- settings, and the microphone check releasing its tracks, in jsdom.

## Running it for real

```bash
pnpm build
pnpm start
```

- Serve it over HTTPS, and set `APP_ORIGIN` to the public origin and `API_BASE_URL` to an address only this server can reach.
- Every page is served with a Content-Security-Policy and a fresh nonce, set in `proxy.ts` from [`content-security-policy.ts`](src/lib/utils/security/content-security-policy.ts). Pages show untrusted code, pull request titles and transcripts, so it limits what injected script could do if escaping ever failed. The call's WebSocket may only reach `wss://api.elevenlabs.io`; if the API's `realtime.websocket_url` points elsewhere, add that host to `connect-src`.
- The API must see this server as its only trusted proxy (`TRUSTED_PROXY_IPS`), so visitors' IPs can't be forged.

## Project layout

```
src/app/(site)/          Pages with the site shell: landing, review list, new review, room, results
src/app/(auth)/          Sign-in, and the sign-in and sign-out actions
src/app/api/             Route handlers the browser calls: review reads and writes, picker, voices
src/app/auth/github/     GitHub's callback
src/proxy.ts             Sends visitors without a session cookie to sign-in; sets each page's CSP
src/components/          Feature components (reviews, room, viewer, settings) and shadcn primitives in ui/
src/hooks/               The call, viewer, results polling, microphone check and select search
src/lib/types/           Types, with Zod schemas first
src/lib/utils/           Helpers by area: realtime, viewer, reviews, github, auth, audio
src/services/            Server-only FastAPI access, one file per API area
tests/                   Vitest
```
