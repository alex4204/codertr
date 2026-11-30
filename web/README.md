# CodeRTR web

The frontend of CodeRTR (working name), hands-free code review by voice for public GitHub repositories, branches and pull requests. Next.js App Router with TypeScript, Tailwind, shadcn aria-vega components, React Aria, and Heroicons.

## Run locally

Start the shared Postgres (`docker compose up -d --wait` from the repository root) and FastAPI on port 8080 in a separate terminal (see `api/README.md`). From `web/`:

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
pnpm dev
```

Open http://localhost:3000 (use `localhost`, not `127.0.0.1`: it must match the API's `CORS_ORIGINS`). On macOS/Linux, use `cp .env.example .env.local`.

`APP_ORIGIN` (default `http://localhost:3000`) is this app's origin, sent to FastAPI by the GitHub callback. `API_BASE_URL` (default `http://127.0.0.1:8080`) points at FastAPI. Only the Next.js server calls it (server components and server actions), so it is not a `NEXT_PUBLIC_` variable. Requests have a 15-second default timeout. The backend owns every rule about repositories, branches, pull requests and limits.

## Sign-in

FastAPI owns sign-in: GitHub OAuth and an opaque, database-backed session in an HttpOnly cookie (`session_id` on local plain HTTP, `__Host-session_id` in production). Next.js never reads the cookie value. `src/services/api/api.ts` forwards it from the browser to FastAPI on every call, adds the browser's `Origin` and `X-Requested-With: codertr-web` to mutations (FastAPI's cross-site protection), and, for sign-in and sign-out only, copies cookies FastAPI sets or clears back to the browser. `/login` has one **Continue with GitHub** button. GitHub returns to `/auth/github/callback`, which hands the result to FastAPI and continues to `/reviews` (or back to `/login` with a message). The GitHub App's callback URL must be `http://localhost:3000/auth/github/callback` in development, and `APP_ORIGIN` must match an entry in the API's `CORS_ORIGINS`.

`src/proxy.ts` sends visitors without a session cookie to `/login` (only `/`, `/login` and the GitHub callback are public). That is only a presence check: pages that need an account call `verifySession()` from `src/services/auth/session.ts`, which asks FastAPI (`GET /auth/session`) and redirects a missing, expired or revoked session to `/login`; an API outage shows the page's own error instead of looping. The navigation shows Sign in or the signed-in GitHub username with Sign out.

## Reviews

Signed-in visitors land on `/reviews`, their reviews, newest first. **New review** (`/reviews/new`) reviews a whole repo, a branch (compared with the default branch unless another is given) or a pull request, picked from your repositories (those the GitHub App can read, private ones included) or any public repository by URL. A microphone check, local only, must pass before continuing. Creating a review opens `/reviews/[id]`, which has a code viewer for the review's pinned files and, for a branch or pull request, its changed files and diffs (highlighted with Shiki). After the call, `/reviews/[id]/results` shows the summary, the code discussed with links to GitHub, and the transcript. The voice room is built but not yet tried live (see [next work](../AGENTS-CONTEXT-SHARE.md#next-work)).

The navbar theme toggle switches between light and dark and persists the choice in localStorage under `codertr-theme`. First visits follow the system preference. The toggle is available on desktop and mobile. Theme setup uses `next-themes` to apply the class before hydration.

## Structure

The folder layout and code conventions are in [`CODING-STANDARDS.md`](./CODING-STANDARDS.md) (project-agnostic) and [`PROJECT-CONTEXT.md`](./PROJECT-CONTEXT.md) (this app). In short: routes in `src/app/`, feature components in `src/components/<feature>/`, shadcn primitives in `src/components/ui/<collection>/`, types in `src/lib/types/`, helpers in `src/lib/utils/`, and server-only FastAPI access in `src/services/` (`api/api.ts` holds `apiFetch`). Exports are named, at the end of each file; default exports only where Next.js requires them. Prettier uses 4 spaces and sorts Tailwind classes.

## Checks

```powershell
pnpm lint
pnpm test
pnpm format:check
pnpm typecheck
pnpm build
```

Use `pnpm start` to serve a production build on port 3000. The review routes render dynamically and does not require the API during the build. Google fonts are downloaded during the initial build.

Use `pnpm format` to apply formatting.

Tests use Vitest (`tests/**/*.test.ts`) with `fetch` mocked. They cover form validation, the API client (errors, network failure, timeouts, non-JSON responses, cookie forwarding and relay, Retry-After), GitHub sign-in, the callback and sign-out, the proxy, review creation and service request URLs.

### Component regression tests

Run `pnpm install --frozen-lockfile`, then `pnpm test`. React Testing Library and jsdom are development dependencies for microphone lifecycle regressions. Test files opt into jsdom with a Vitest environment comment; existing service/schema tests remain in Node. Provider SDKs, server actions and media APIs are mocked, so these tests do not use credentials or start calls.
