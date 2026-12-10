# Web agent instructions

Before **any** change in this project, however small (code, config, styles, tests or scripts), read this file and the repository's root [`AGENTS.md`](../AGENTS.md), which applies across the repository.

This file has two parts: the coding standards, which are project-agnostic rules, and the project context, which is what's specific to this app and adds to them. Run the checks the standards list (`pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`) before you finish. If a request would break a rule, say so instead of quietly breaking it.

## Coding standards

These apply to **every** change, however small. If a rule here conflicts with what existing code does, the rule wins: fix the code you touch, and mention the mismatch rather than copying it. If a rule seems wrong for a case, say so before breaking it.

The one standing exception: where a framework or library convention requires a specific form (for example Next.js only reading a proxy's `config` when it is exported inline), follow the convention. Keep the exception to that line, disable the lint rule there only, and say why in a comment.

Many rules are enforced by ESLint and Prettier. Passing the checks is the minimum, not the whole standard.

### Before you finish any change

Run all five and fix what they report. Do not hand work back with any of them failing.

```bash
pnpm format       # Prettier
pnpm lint         # ESLint (pnpm lint --fix sorts imports)
pnpm typecheck    # next typegen + tsc
pnpm test         # Vitest
pnpm build        # catches errors the others miss
```

- Use **pnpm** for everything. Never npm or yarn, and never commit another lockfile.
- Do not commit or push unless asked.

### Functions and exports

- **Arrow functions only.** No `function` declarations or function expressions, including callbacks. (Generators are the one thing arrows can't express; avoid needing them. Class methods and constructors are allowed where a class is unavoidable, for example a test double.)
- Return expressions directly; use a block body only when there is logic.
- **Avoid `let`.** Use `const` with expressions, ternaries and derived values. Needing `let` usually means the code should be restructured. (Generated shadcn files are exempt.)
- **Exports go at the bottom of the file, in a single `export { … }`.** Nothing is exported inline. Types are exported there too (`type Foo`).
- **Named exports by default.** A default export is allowed only where the framework requires it (in Next.js: `page`, `layout`, `template`, `not-found`, `error`, `global-error`, `loading`, `default`, `sitemap`, `robots`, `opengraph-image`, `proxy` and config files). Never add a default export elsewhere, and never add barrel (`index.ts`) files.
- Import with the `@/` alias, not long relative paths. Use `import type` for types. Imports are ordered packages first, then `@/`, alphabetically, with a blank line between groups.
- Use `.tsx` only for files that contain JSX; everything else is `.ts`.

### Next.js

- Next.js changes quickly and is likely newer than your training data. **Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code**, and heed deprecation notices.
- Server Components by default. Keep `"use client"` to the smallest leaf that needs state, effects or browser APIs, and pass server-rendered content to it as `children` where possible. A dialog or button child does not make its parent a client component.
- With Cache Components on, `await params` / `searchParams` / `cookies()` only inside a component wrapped in `<Suspense>`, never at the top of a page.
- Every dynamic route has `generateStaticParams` where its values are known at build time, and uses `notFound()` for unknown ones.
- Code that must never reach the browser starts with `import "server-only"`.
- Reads happen in Server Components. Mutations use **Server Functions / Actions**. **Use client-side `fetch` only when nothing else works**, such as polling or a streaming response from a Route Handler. Validate every input to a Server Function or Route Handler as if it were hostile, because it can be called directly.
- Never use the Pages Router or `getServerSideProps`-style APIs.

#### Pages, data and actions

- A route's `page.tsx` is an async Server Component that reads all of that route's data, top to bottom, and passes plain data down as props. Components below it only render: they are synchronous and do not fetch. A slow section that must stream independently may be an async component inside `<Suspense>`, as a deliberate exception.
- Keep a page to **at most two return paths**: an early return for invalid input and the main render. Show failed reads inline in the main render rather than as extra returns.
- Validate `params` and `searchParams` with one `safeParse` against an explicit object schema.
- Static route chrome that must stay visible during loading and error states belongs in the segment's `layout.tsx`.
- Server Actions for a feature live in a single `actions.ts` (`"use server"`) at the root of that feature's folder under `src/app/`, never in nested sub-routes and never several per feature. Exported actions must be statically `async` arrows. Keep them thin: validate input, call a service, `revalidatePath` / `redirect`.
- Use a `<form>` only for a real submission that creates or changes data. Controls that only change the URL or UI state (filters, search bars) use controlled state, not a form.
- Every data-fetching route has a `loading.tsx` skeleton that mirrors the loaded page's layout, with one `role="status"` and screen-reader text, and decorative blocks hidden with `aria-hidden`. Never a lone spinner for a page.

### Formatting

Prettier decides. Do not hand-format or fight it.

- 4 spaces, never tabs. Semicolons always.
- Tailwind classes are sorted by `prettier-plugin-tailwindcss` (it also sorts inside `cn()` and `cva()`).
- Format the whole repo with `pnpm format`; don't leave formatting churn out of a diff.

### TypeScript

- Strict. No `any`, no non-null `!` to silence a real problem, no `@ts-ignore`.
- Use types the library already provides (`PageProps<…>`, `LayoutProps<…>`, an SDK's message types) instead of redefining them.
- Define data contracts as Zod schemas and derive types with `z.infer`. Never maintain a handwritten copy of a type a schema already describes.
- A fixed set of names or codes is a Zod enum (`z.enum`, with `.extract` for a subset and `safeParse` to test membership), not a `Set` or a union typed by hand.
- Parse and validate anything from outside the program (user input, request bodies, files, env vars) with `safeParse`, and fail with a message that names the file or field. Never let a raw `ZodError` reach the UI. Responses from your own typed backend are trusted as typed, not revalidated on every request.
- Keep comments for _why_, not _what_. No commented-out code. Explain every non-trivial regular expression in a comment: what it matches and its edge cases.
- Secrets are read from the environment on the server only. Never log them, ship them to the client or commit them. Only intentionally public values use `NEXT_PUBLIC_`.

### Project layout

| Path                        | What belongs there                                                                                                                                                                                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                  | Routes and framework special files only. Keep pages thin.                                                                                                                                                                     |
| `src/components/ui/`        | Generic, themed shadcn primitives. No app-specific logic.                                                                                                                                                                     |
| `src/components/<feature>/` | A feature's components, once it has more than one (see below).                                                                                                                                                                |
| `src/components/providers/` | Components that only wrap the app to supply settings or context to everything inside.                                                                                                                                         |
| `src/lib/`                  | Shared domain logic safe for server and client.                                                                                                                                                                               |
| `src/lib/types/`            | **All** types. Zod schemas at the top of each file, `z.infer` types below.                                                                                                                                                    |
| `src/lib/utils/`            | **All** small generic helper functions, one concern per file (`cn.ts`, `slug.ts`…). Helpers that only serve one area go in a subfolder named after it (`utils/<area>/`). Do not define a helper inline if it could live here. |
| `src/services/`             | Server-side integrations, one folder each. Always `server-only`.                                                                                                                                                              |
| `src/hooks/`                | Client hooks.                                                                                                                                                                                                                 |

- Files are kebab-case. Components are PascalCase, **one component per file**. A small helper component used only inside its file may stay there when a file of its own would be overkill.
- **A component must earn its own file.** Create one only when it is:
    - **reused** in more than one place;
    - **a boundary**: the `"use client"` part of a server page, a component that reads data with `use()` inside `Suspense`, or the owner of a hook's state that its parent shouldn't re-render for;
    - **large or independent enough** that keeping it in its parent would make the parent hard to read.

    Otherwise keep the markup in its parent: a page's own sections belong in its `page.tsx`.

- **No pass-through wrappers.** A component that only wraps one child in a `div`, or forwards its props to one child, is merged into its parent or its child.
- **Name pages as pages.** A `page.tsx` names its component `Page`. When a page needs a `"use client"` part (browser state such as a live call or polling), that component is its page body: name it after the page with a `Page` suffix, in a `-page.tsx` file (`ReviewRoomPage` in `review-room-page.tsx`), and keep data loading in `page.tsx`.
- **Shared page structure belongs in the route's `layout.tsx`** (or a route group's), not in a wrapper component each page renders.
- Aim for page → feature component → library components. Go deeper only for one of the reasons above.
- Component and hook files hold the component or hook and nothing else: no helper functions, constants or standalone types beside it. Those go in `lib/utils/` and `lib/types/`. Keep hooks to wiring state and effects; put the steps they run in `lib/utils/<area>/`.
- Name things for what they are or do (`useViewer`, `viewerDocuments`), never for a mechanism (`useLoaded`).
- A primitive made of several parts gets a subfolder with one file per part: `ui/panel/panel.tsx`, `ui/panel/panel-header.tsx`, `ui/panel/panel-title.tsx`. A single-file primitive stays flat: `ui/badge.tsx`. A primitive's own CVA variants, context and tightly coupled helpers live beside it (`ui/button/button-variants.ts`), not in `lib/utils/`.
- Once a feature has more than one component, group them in a folder under `src/components/` named after the feature. A feature with a single component stays in the most fitting shared folder.
- A feature that opens in a panel or modal is one component unless part of it meets the rules above, for example content that loads with `use()` inside `Suspense`.
- No `constants/` or `schemas/` folders: static options are helpers in `lib/utils/`, schemas live with their types.
- Put new code where the table (or the project context's layout table) says. If nothing fits, ask rather than creating a new top-level folder.

### UI and styling

- **Build UI from the component library** (`src/components/ui/`: the shadcn collection plus the project's own generic primitives). Use a component whenever one fits, for its look, its semantics and its accessibility.
    - **Interactive controls always come from the library**: links, buttons and form fields (`<a>`, `<button>`, `<input>`, `<select>`, `<textarea>`), because the library owns their focus, hover, disabled and keyboard behaviour. A lint rule enforces this outside `src/components/ui/`; a hidden form input is allowed. A real one-off gets `// eslint-disable-next-line no-restricted-syntax -- <why>`.
    - **Plain HTML with Tailwind is fine for a one-off**: a wrapper, a small label, a single tweak. Once the same styled markup is needed a second time, or a long class string is recreating something the library has, make it a component (a generic primitive in `src/components/ui/`, or a feature component) and use that in both places. Never copy a class string between files.
    - If nothing in the library fits, first add the shadcn component with the CLI. If shadcn has none, add a generic primitive to `src/components/ui/` (no app logic).
    - Tailwind in feature code is mainly for layout (flex, grid, gap, spacing, width, responsive placement) and small adjustments to a component.
- Colours, radius and fonts come from the theme tokens in the global stylesheet. **No hard-coded colours.** Every change must look right in both light and dark mode, and theme-dependent markup must not render before hydration.
- Match the project's established look (described under Look in the project context). Do not introduce a new visual style.
- **Animation is for navigation and transitions** (page changes, moving indicators). Do not add decorative animation. Respect `prefers-reduced-motion`.
- Accessibility is not optional: real buttons and links, labels on icon-only buttons, decorative icons `aria-hidden`, visible focus, and explicit loading, empty and error states.
- Headings are real elements inside shared primitives (`<CardTitle><h3>…</h3></CardTitle>`), never `role="heading"` patches, and levels stay in order: the route's `<h1>`, then sections at `<h2>`, items within them at `<h3>`.
- Interactive primitives own their own behaviour (for example, buttons show a pointer cursor when enabled and the default cursor when disabled); callers never patch it per use.
- Long dialogs keep the modal shell clipped to its rounded corners and scroll only the body; headers and footers stay outside the scroll area and do not shrink.
- Inputs are at least 16px on phones, or iOS zooms the page in when one is focused.

### Testing

- Add tests for meaningful behaviour and failure paths, not just the happy path.
- Tests never call real services or need credentials: mock `fetch` and third-party SDKs. Component tests opt into jsdom per file; everything else runs in Node.

### Content and copy

- Only state things that are true and that the owner has provided. **Never invent** names, dates, metrics or claims.
- Long-form content (articles, profiles, entries) lives in files, validated at build time, never hard-coded in components. A bad file should fail the build with a message that names it. Interface text (labels, short messages) stays with its component.
- Refer to people without guessing their pronouns.

## Project context

What's specific to this project: the Next.js frontend of CodeRTR, a hands-free code review tool for GitHub repositories, branches and pull requests: any public one, and private ones the user can read through the GitHub App. These rules add to the coding standards above. Repository-wide rules (the API envelope, scope, British English) are in the root [`../AGENTS.md`](../AGENTS.md).

### Product and boundaries

- A proof of concept: choose a repo, branch or pull request, talk it through with a voice reviewer that reads the code and shows the lines it means, then see a summary. Read-only: it never writes to GitHub. Keep changes focused on that flow. See the [review API contract](../api/app/routes/reviews/AGENTS.md).
- **FastAPI owns business logic** and every external integration (GitHub, ElevenLabs). Next.js owns the browser experience. Never duplicate an API rule in the frontend (URL and branch rules, limits, ownership, the review lifecycle); call the API and show what it says.
- The browser never calls FastAPI directly. Next.js server code calls it and forwards the visitor's session cookie.

### Stack

Next.js 16 (App Router, Turbopack, Cache Components off), React 19, TypeScript strict, Tailwind 4, shadcn `aria-vega` (React Aria) components, **Heroicons** (`@heroicons/react/24/outline`; never Lucide or another icon set, and brand logos Heroicons lacks go in `src/components/icons/`), `next-themes`, Zod 4, Vitest with React Testing Library. Audio: `wavtools` for the call's microphone and playback, `howler` for the Settings voice samples. Managed with pnpm; dev server on port 3000.

### Layout

These add to the layout in the coding standards.

| Path                              | What belongs there                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(site)/`                 | Pages with the site shell. Its `layout.tsx` owns the navigation, skip link, content width and footer; pages never duplicate it. See Page width below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/app/(auth)/`                 | Sign-in, standing alone (logo and form, no navigation). `actions.ts` holds the sign-in and sign-out actions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/app/(site)/reviews/`         | The list (`(list)/`, the signed-in home at `/reviews`), setup (`new/`) and a review (`[id]/`), sharing one `actions.ts`. The `(list)` group keeps the list's chrome off the review pages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `src/proxy.ts`                    | Optimistic sign-in redirect (cookie presence only), and each page's CSP. See Authentication.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/components/auth/`            | GitHub sign-in card and account button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `src/components/icons/`           | Icons Heroicons doesn't have, such as brand logos, one per file. See its `AGENTS.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/components/reviews/`         | Review list, new-review form, microphone check, overview, voice orb, transcript and the landing page's review-room preview; the room in `room/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/components/viewer/`          | The code viewer: file tree, changed files, tabs, file and diff documents, selection bar. The room owns its state (`hooks/use-viewer.ts`) and passes it in.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/components/reviews/results/` | The results page: `ReviewResultsPage` (its client body, polling until final), the summary and the code discussed (links to GitHub at the pinned commit), laid out like a pull request page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/components/reviews/room/`    | The review room: two same-size participant tiles (the reviewer's orb and the user's avatar), the code viewer and always-on captions (the reviewer's words as it speaks, with every tool call in place as a pill: "Reading src/app.ts…" with a spinner, then "Read src/app.ts" with a tick), with the call controls and the review's menu at the title's top right in `ReviewHeader`. The room and the results both render `ReviewHeader` first, inside `reviews/[id]/layout.tsx`, which spaces it from the body, so the header matches on both. Side by side for now (`roomLayout`); code-focus and call-focus layouts remain supported for a later picker. |
| `src/components/navigation/`      | The navigation bar and its tools (theme toggle).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/components/settings/`        | The Settings window from the avatar menu (`SettingsDialog`: sections on the left, the chosen one beside them) and its voice section, which loads `/api/settings/voice` when the window opens, plays samples one at a time with Howler (each fetched through `/api/settings/voice/[id]/preview`, since the sample host sends no CORS headers; Howler decodes them in full, so the progress bar matches the sound) and saves with `saveVoiceAction` (`app/(site)/actions.ts`). A change applies from the next call.                                                                                                                                           |
| `src/components/providers/`       | Theme provider and the React Aria router provider (so React Aria links navigate client-side).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `src/services/api/api.ts`         | `apiFetch`, the one FastAPI client. See below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/services/<feature>/`         | One file of endpoint functions per API feature (`auth`, `reviews`), plus that feature's server helpers (`auth/session.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/lib/utils/<area>/`           | Helpers and static options for one area (`auth`, `reviews`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `tests/`                          | Vitest tests (`*.test.ts`), `setup.ts` (mocks `server-only` and `next/headers`) and `request-context.ts` (the fake request those mocks read).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

#### Page width

- Main pages (the reviews list, a review's room and its results) use the full content width the site layout gives them; they never add their own `max-w-*`.
- Form pages (new review, sign-in) are narrow and centred: `max-w-2xl` in the site shell, `max-w-md` for sign-in.
- Long content scrolls with the page rather than inside a fixed-height panel. Side panels beside it are shorter by design and stick in view (`lg:sticky lg:top-6`), as on the results page.

### The API client and services

- `apiFetch<T>(path, { query, json, ...fetchOptions })` resolves the path against `API_BASE_URL` (server-only, default `http://127.0.0.1:8080`), applies a 15-second timeout, sets `Accept` (and `Content-Type` for `json` bodies) and passes every other fetch option through. Do not call `fetch` for FastAPI anywhere else.
- It **never throws**: it always resolves to the `{ success, data, error }` envelope. Network failures (`network_error`) and malformed responses (`invalid_response`) come back in that shape with user-safe messages, and a `Retry-After` header is added to the error as `retryAfter` (seconds). Callers branch on `error.code`, never on the message. Pages show failures inline with `ErrorAlert`; actions return the message.
- It owns the auth plumbing so callers never do: it forwards only the FastAPI session and sign-in attempt cookies, sends the visitor's IP as `X-Forwarded-For` (the last entry Next.js has, since earlier ones can be forged; FastAPI's per-visitor limits need it and trust it only from `TRUSTED_PROXY_IPS`), adds the incoming browser `Origin` and `X-Requested-With: codertr-web` to mutations, and, only for calls that pass `relayCookies: true` (sign-in start, the GitHub callback and sign-out), relays cookies FastAPI sets or clears back to the browser. Never relay on other calls: Next.js throws if a page render sets a cookie. Never log, return or expose the cookie value.
- Service functions have domain names (`listReviews`, `getReviewById`, `listRepositories`). Each names its endpoint, method, query or body and cache options, and returns the `apiFetch` result, with no other plumbing and no JSX, titles or view models. Only add operations backed by a real endpoint and a current consumer; never implement a detail lookup by fetching and searching a collection.
- Successful data uses named fields (`data.reviews`, `data.review`), matching the API's envelope rules.

### Authentication

- FastAPI owns GitHub sign-in and HttpOnly cookie sessions; see the [GitHub sign-in contract](../api/app/routes/auth/AGENTS.md). `signInWithGithubAction` calls `POST /auth/github/start`, relays the five-minute attempt cookie and redirects only to `https://github.com`. `src/app/auth/github/callback/route.ts` (public in the proxy) posts GitHub's `state` with `code` or `error: "access_denied"` to FastAPI, with `APP_ORIGIN` as the Origin because GitHub's redirect carries none. It answers with a no-store, no-referrer page that meta-refreshes to `/reviews`, so the SameSite=Strict session cookie is sent on the first signed-in request; a redirect would keep the navigation cross-site. Failures go to `/login?error=<code>`, which only ever shows fixed messages from `lib/utils/auth/sign-in-errors.ts`. Never retry a callback: the state is single use.
- Show `github_login` where the user is named.
- `src/proxy.ts` only checks that a session cookie exists, because it also runs for prefetches. Pages that need an account call `verifySession()` from `services/auth/session.ts`, which asks FastAPI and redirects a missing, expired or revoked session to `/login`; an outage falls through to the page's own error, never a redirect loop. Display-only reads (navigation, landing and login redirects) use `getUser()`. Both share one cached `GET /auth/session` per render.
- The proxy also serves every page (not `/api/`) with the Content-Security-Policy from `lib/utils/security/content-security-policy.ts` and a fresh nonce. Next.js reads the nonce from the request's policy and adds it to its own scripts; the root layout reads the `x-nonce` header for next-themes' inline script, which also renders every page per request, as nonces need. Scripts need the nonce (`'strict-dynamic'` covers what they load, including wavtools' worklets); inline styles stay allowed because components set `style` attributes. When a page needs a new host (an image, media or WebSocket origin), add that one host to its directive rather than loosening the policy.
- Layouts are not re-run on client navigation, so a layout's session read is for display only, never an access check.
- Mutations go through Server Actions, which get Next.js's built-in Origin check. A Route Handler that calls FastAPI must check `Origin` itself. Never widen `serverActions.allowedOrigins`.
- The rate-limit countdown on sign-in comes from `Retry-After`, never hardcoded.

### Reviews

- Reviews belong to the signed-in user; FastAPI checks ownership on every call, so the frontend sends nothing but the session cookie. Each create request makes a new review, so the submit button is disabled while one is pending. Reviews are kept until their owner deletes them, one from `ReviewMenu` (the ⋯ menu on the room and results pages, which then returns to the list) or several from the list's Actions menu. Both confirm in `DeleteReviewsDialog`, which calls `deleteReviewsAction` and toasts how many went; FastAPI refuses during a call. A user keeps at most `max_reviews` (30). The list reads `?page=` and `?per_page=` (10, 20 or 30; `reviewListParamsSchema`), shows how many are used with the New review button (disabled when full), offers page sizes and links once there are more than 10, and sends a page past the end to the last page. `/reviews/new` shows a notice instead of the form when full, and a `review_limit_reached` failure toasts with a "Your reviews" button.
- Three modes, one form: whole repo (`repo_url`), branch (`repo_url`, `head_branch`, optional `base_branch`) and pull request (`pull_request_url`). The API pins every revision at creation and owns all URL and branch rules.
- The form takes its target from "My repositories" (a repository dropdown, from the [repository picker contract](../api/app/routes/github/AGENTS.md)) or "Any public repository" (a pasted link). The page lists the user's repositories on the server. A pasted link is checked once typing pauses through `src/app/api/github/resolve/route.ts`; the web never parses GitHub links. Either way, `RepositoryTargetFields` then shows the same fields for the chosen repository: its branches and open pull requests load in the browser through `src/app/api/github/repos/[owner]/[repo]/[list]/route.ts`, read once each with `use()` from `githubChoices()`. In a pull request review a pull request link is used as it is (labelled when closed or merged). Show `install_url` when a repository is missing, and `PrivateCodeNotice` for a private repository.
- Branch and pull request dropdowns hold the first 100. When that was `truncated`, `useSelectSearch` sends the typed text as `?query=` after a pause and shows the API's ranked matches; the chosen option always stays listed so the dropdown can show it.
- One tab panel serves every review type and the form holds the picked repository and the pasted link, so switching type keeps them. A branch review of a repository with only its default branch, or a pull request review of one with no open pull requests, shows only `UnavailableModeNotice` in place of the fields. Continue stays disabled until there is a repository and while the type can't be used on it (`hooks/use-unavailable-mode.ts`, rules in `lib/utils/github/mode-availability.ts`). The API still validates every target.
- Starting a review issues a paid Realtime session: never call it automatically or retry it. On end, navigation, disconnect or failure, close the provider socket and release the microphone.
- The microphone check is local only and must never start a cloud call; it always releases its tracks.
- The browser reaches a review's endpoints (viewer reads, agent tools, the call's writes, results polling) through one Route Handler, `src/app/api/reviews/[id]/[...path]/route.ts`. It forwards only the endpoints `reviewReadEndpointSchema` (by GET) and `reviewWriteEndpointSchema` (by POST) list, refuses writes whose `Origin` isn't `APP_ORIGIN`, and returns FastAPI's envelope with its status and `Retry-After`. It is a Route Handler rather than server actions because those run one at a time. The proxy lets `/api/` through so a signed-out fetch gets FastAPI's `unauthenticated` instead of a redirect. Add an endpoint to those schemas rather than adding another handler. Route Handlers answer with `services/api/route-response.ts`, and the browser calls them with `lib/utils/browser-fetch.ts`. The browser never calls FastAPI directly.

### Code viewer

- Reads go through `lib/utils/reviews/review-client.ts` (the browser's calls to the review Route Handler) and `review-reads.ts`, which keeps each successful file, folder, change list and diff for the page's lifetime: every revision is pinned, so they never change. The viewer and the reviewer's tools share one `reviewReads`, so a file the reviewer read opens instantly. Searches aren't kept. This is the app's one use of client-side fetch: the room reads code on demand during a live call.
- Highlighting is Shiki's core with the JavaScript regex engine, loaded on first use, with languages loaded per file (`lib/utils/viewer/highlighter.ts`). Each token carries its GitHub light and dark colours as CSS variables and the theme picks one, so a theme switch doesn't re-highlight. These syntax colours are the one exception to theme tokens.
- Files and diffs render in the `code-block` primitive. The reviewer's highlight is tinted and scrolled into view; the user selects lines by selecting code as usual, and the viewer reports the line range (head lines when a diff selection touches any, otherwise before lines).
- Components read documents with React's `use()` inside `Suspense`, from `lib/utils/viewer/viewer-documents.ts`, which reads and highlights each file, diff, folder and change list once per room and keeps the promise, failures included, so every render gets the same one.
- Show partial coverage (a folder listed in part, a file or diff cut short, a missing diff) with `ViewerNotice`.

### Review call

- The call follows ElevenLabs' Next.js example for its standalone Realtime API: `@openai/agents-realtime` (`RealtimeAgent`, `RealtimeSession`, `OpenAIRealtimeWebSocket`) connects with FastAPI's short-lived client secret, and `wavtools` records 24 kHz PCM16 and plays the reviewer back. Don't hand-roll audio or the WebSocket protocol.
- The SDK sends its own session.update on connect, so the agent and session config are built from `realtime.session` in the `start` response (FastAPI's instructions, tools, audio formats, turn detection and voice): `lib/utils/realtime/review-session.ts`. The prompt and tool definitions stay in the API.
- `hooks/use-review-call.ts` wires the call to React; its steps (following the session, connecting in time, asking for the reviewer's greeting once connected, nudging a reviewer that stalls after a tool result, letting it finish its sentence, ending on page close) are in `lib/utils/realtime/review-call.ts`. Start only on the user's press, never retried. End lets the reviewer finish its sentence (up to 15 seconds), closes, then posts `end` with the transcript, tool turns included, and opens the results. The API writes the summary from the transcript, so the results page shows it as pending until `final`.
- Tool handlers (`lib/utils/realtime/review-tools.ts`) validate the model's arguments with Zod, read through the shared cache, and answer in short sentences; they never throw. `show_code` opens the diff when it shows the lines, otherwise the file, and records the reference until the review's limit.
- `/reviews/[id]/results` renders the server's results, then `hooks/use-review-results.ts` checks again every three seconds until `final`. Ended reviews open there instead of the room. Selections reach the reviewer as system notes without asking for a reply. The room is side by side for now (`roomLayout` in `lib/utils/reviews/room-layouts.ts`). The automatic layout is built but not offered yet: code focus for 45 seconds after a code tool, side by side while code is open, call focus otherwise.

### Look

Theme tokens are in `src/app/globals.css` (neutral base colour, CSS variables, plus `success`, `warning` and `info` status colours beside `destructive`). Inter for text and Geist Mono for code. Light and dark themes via `next-themes`, class-based, stored in localStorage under `codertr-theme`; the toggle is in the navigation on mobile and desktop.

### Components

- Only the shadcn `aria-vega` components (and parts of them) that the app uses are checked in; delete one when its last use goes. Add another with the shadcn CLI when a feature needs it, and adapt generated files and updates to these conventions (named exports, arrow functions, file layout, Heroicons) instead of overwriting local files. shadcn has no Heroicons option, so replace generated icon imports by hand.
- Import `cn` from the `cn` package.
- `Button` and `LinkButton` own their cursor behaviour (pointer when enabled, default when disabled, including React Aria disabled states).
- Which component to use (see UI and styling in the coding standards; `pnpm lint` flags raw links, buttons and form fields outside `ui/`):

    | Need                                                  | Use                                                                                                                                                                                                 |
    | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | A page's heading (label, title, description, actions) | `PageHeader` (`ui/page-header.tsx`; `size="sm"` for long titles). Review pages use it through `ReviewHeader`.                                                                                       |
    | A link inside text, a title link, a quiet nav link    | `TextLink` (`ui/link/`), variants `underline`, `subtle`, `muted`, `plain`; `external` opens a new tab with an icon                                                                                  |
    | A link that looks like a button                       | `LinkButton`                                                                                                                                                                                        |
    | An action                                             | `Button` (variants include `ghost`, `outline`, `destructive`, `link`, `underline`), `Toggle` for on/off                                                                                             |
    | A row in a list of choices, such as a file tree       | `ListButton` (`isActive` marks the current one)                                                                                                                                                     |
    | A row in a list, linked or not                        | `Item` in an `ItemGroup` (each in a `role="listitem"` wrapper), with `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`                                                                   |
    | A set of related actions behind one button            | `DropdownMenu` with `DropdownMenuItem` (`variant="destructive"` for dangerous ones)                                                                                                                 |
    | A confirmation                                        | `AlertDialog`                                                                                                                                                                                       |
    | The result of an operation (saved, deleted, failed)   | A toast: `toast.success`, `toast.error`, `toast.warning`, `toast.info` from `sonner`, coloured by the theme's status tokens. Keep `Alert` for a page's own state, such as a list that couldn't load |
    | A panel of content, an empty state, a message         | `Card`, `Empty`, `Alert`                                                                                                                                                                            |
    | A form field                                          | `Field` with `FieldLabel`, `Input`, `Select`                                                                                                                                                        |

    The skip link is `SkipLink` (`ui/skip-link.tsx`). The landing preview (`review-preview.tsx`) is an illustration, so it may draw its mock code panel with plain HTML.

- Dropdowns use the React Aria `Select` (`ui/select/`), whose popover is styled like the rest of the app, never a native `<select>`, whose list can't be styled. Long lists use `SearchableSelectField`, which adds a search box that filters as you type. A choice between a few options that should stand out uses `RadioGroup` with `RadioCard`.

### Tests

`pnpm test` runs Vitest on `tests/**/*.test.ts` with `@/` resolving to `src/`. Mock `fetch` with `vi.stubGlobal`; arrange the visitor's cookies and headers through `tests/request-context.ts`. Never call the real API.

### Environment

`API_BASE_URL` in `.env.local` (see `.env.example`). Browse via `http://localhost:3000`, not `127.0.0.1`: FastAPI's `CORS_ORIGINS` must match the browser's origin exactly. No secrets live in the web project.

### Copy

British English ("summarise", "colour"). The product is CodeRTR (a working name); the voice is "the reviewer". Refer to people without guessing their pronouns.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
