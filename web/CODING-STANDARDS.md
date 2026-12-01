# Coding standards

These apply to **every** change, however small. If a rule here conflicts with what existing code does, the rule wins: fix the code you touch, and mention the mismatch rather than copying it. If a rule seems wrong for a case, say so before breaking it.

The one standing exception: where a framework or library convention requires a specific form (for example Next.js only reading a proxy's `config` when it is exported inline), follow the convention. Keep the exception to that line, disable the lint rule there only, and say why in a comment.

These are project-agnostic rules. Anything specific to this project (its features, folders, API and visual style) is in [`PROJECT-CONTEXT.md`](./PROJECT-CONTEXT.md), which adds to these rules.

Many rules are enforced by ESLint and Prettier. Passing the checks is the minimum, not the whole standard.

## Before you finish any change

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

## Functions and exports

- **Arrow functions only.** No `function` declarations or function expressions, including callbacks. (Generators are the one thing arrows can't express; avoid needing them. Class methods and constructors are allowed where a class is unavoidable, for example a test double.)
- Return expressions directly; use a block body only when there is logic.
- **Avoid `let`.** Use `const` with expressions, ternaries and derived values. Needing `let` usually means the code should be restructured. (Generated shadcn files are exempt.)
- **Exports go at the bottom of the file, in a single `export { … }`.** Nothing is exported inline. Types are exported there too (`type Foo`).
- **Named exports by default.** A default export is allowed only where the framework requires it (in Next.js: `page`, `layout`, `template`, `not-found`, `error`, `global-error`, `loading`, `default`, `sitemap`, `robots`, `opengraph-image`, `proxy` and config files). Never add a default export elsewhere, and never add barrel (`index.ts`) files.
- Import with the `@/` alias, not long relative paths. Use `import type` for types. Imports are ordered packages first, then `@/`, alphabetically, with a blank line between groups.
- Use `.tsx` only for files that contain JSX; everything else is `.ts`.

## Next.js

- Next.js changes quickly and is likely newer than your training data. **Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code**, and heed deprecation notices.
- Server Components by default. Keep `"use client"` to the smallest leaf that needs state, effects or browser APIs, and pass server-rendered content to it as `children` where possible. A dialog or button child does not make its parent a client component.
- With Cache Components on, `await params` / `searchParams` / `cookies()` only inside a component wrapped in `<Suspense>`, never at the top of a page.
- Every dynamic route has `generateStaticParams` where its values are known at build time, and uses `notFound()` for unknown ones.
- Code that must never reach the browser starts with `import "server-only"`.
- Reads happen in Server Components. Mutations use **Server Functions / Actions**. **Use client-side `fetch` only when nothing else works**, such as polling or a streaming response from a Route Handler. Validate every input to a Server Function or Route Handler as if it were hostile, because it can be called directly.
- Never use the Pages Router or `getServerSideProps`-style APIs.

### Pages, data and actions

- A route's `page.tsx` is an async Server Component that reads all of that route's data, top to bottom, and passes plain data down as props. Components below it only render: they are synchronous and do not fetch. A slow section that must stream independently may be an async component inside `<Suspense>`, as a deliberate exception.
- Keep a page to **at most two return paths**: an early return for invalid input and the main render. Show failed reads inline in the main render rather than as extra returns.
- Validate `params` and `searchParams` with one `safeParse` against an explicit object schema.
- Static route chrome that must stay visible during loading and error states belongs in the segment's `layout.tsx`.
- Server Actions for a feature live in a single `actions.ts` (`"use server"`) at the root of that feature's folder under `src/app/`, never in nested sub-routes and never several per feature. Exported actions must be statically `async` arrows. Keep them thin: validate input, call a service, `revalidatePath` / `redirect`.
- Use a `<form>` only for a real submission that creates or changes data. Controls that only change the URL or UI state (filters, search bars) use controlled state, not a form.
- Every data-fetching route has a `loading.tsx` skeleton that mirrors the loaded page's layout, with one `role="status"` and screen-reader text, and decorative blocks hidden with `aria-hidden`. Never a lone spinner for a page.

## Formatting

Prettier decides. Do not hand-format or fight it.

- 4 spaces, never tabs. Semicolons always.
- Tailwind classes are sorted by `prettier-plugin-tailwindcss` (it also sorts inside `cn()` and `cva()`).
- Format the whole repo with `pnpm format`; don't leave formatting churn out of a diff.

## TypeScript

- Strict. No `any`, no non-null `!` to silence a real problem, no `@ts-ignore`.
- Use types the library already provides (`PageProps<…>`, `LayoutProps<…>`, an SDK's message types) instead of redefining them.
- Define data contracts as Zod schemas and derive types with `z.infer`. Never maintain a handwritten copy of a type a schema already describes.
- A fixed set of names or codes is a Zod enum (`z.enum`, with `.extract` for a subset and `safeParse` to test membership), not a `Set` or a union typed by hand.
- Parse and validate anything from outside the program (user input, request bodies, files, env vars) with `safeParse`, and fail with a message that names the file or field. Never let a raw `ZodError` reach the UI. Responses from your own typed backend are trusted as typed, not revalidated on every request.
- Keep comments for _why_, not _what_. No commented-out code. Explain every non-trivial regular expression in a comment: what it matches and its edge cases.
- Secrets are read from the environment on the server only. Never log them, ship them to the client or commit them. Only intentionally public values use `NEXT_PUBLIC_`.

## Project layout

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
- Put new code where the table (or `PROJECT-CONTEXT.md`) says. If nothing fits, ask rather than creating a new top-level folder.

## UI and styling

- **Build UI from the component library** (`src/components/ui/`: the shadcn collection plus the project's own generic primitives). Use a component whenever one fits, for its look, its semantics and its accessibility.
    - **Interactive controls always come from the library**: links, buttons and form fields (`<a>`, `<button>`, `<input>`, `<select>`, `<textarea>`), because the library owns their focus, hover, disabled and keyboard behaviour. A lint rule enforces this outside `src/components/ui/`; a hidden form input is allowed. A real one-off gets `// eslint-disable-next-line no-restricted-syntax -- <why>`.
    - **Plain HTML with Tailwind is fine for a one-off**: a wrapper, a small label, a single tweak. Once the same styled markup is needed a second time, or a long class string is recreating something the library has, make it a component (a generic primitive in `src/components/ui/`, or a feature component) and use that in both places. Never copy a class string between files.
    - If nothing in the library fits, first add the shadcn component with the CLI. If shadcn has none, add a generic primitive to `src/components/ui/` (no app logic).
    - Tailwind in feature code is mainly for layout (flex, grid, gap, spacing, width, responsive placement) and small adjustments to a component.
- Colours, radius and fonts come from the theme tokens in the global stylesheet. **No hard-coded colours.** Every change must look right in both light and dark mode, and theme-dependent markup must not render before hydration.
- Match the project's established look (described in `PROJECT-CONTEXT.md`). Do not introduce a new visual style.
- **Animation is for navigation and transitions** (page changes, moving indicators). Do not add decorative animation. Respect `prefers-reduced-motion`.
- Accessibility is not optional: real buttons and links, labels on icon-only buttons, decorative icons `aria-hidden`, visible focus, and explicit loading, empty and error states.
- Headings are real elements inside shared primitives (`<CardTitle><h3>…</h3></CardTitle>`), never `role="heading"` patches, and levels stay in order: the route's `<h1>`, then sections at `<h2>`, items within them at `<h3>`.
- Interactive primitives own their own behaviour (for example, buttons show a pointer cursor when enabled and the default cursor when disabled); callers never patch it per use.
- Long dialogs keep the modal shell clipped to its rounded corners and scroll only the body; headers and footers stay outside the scroll area and do not shrink.
- Inputs are at least 16px on phones, or iOS zooms the page in when one is focused.

## Testing

- Add tests for meaningful behaviour and failure paths, not just the happy path.
- Tests never call real services or need credentials: mock `fetch` and third-party SDKs. Component tests opt into jsdom per file; everything else runs in Node.

## Content and copy

- Only state things that are true and that the owner has provided. **Never invent** names, dates, metrics or claims.
- Long-form content (articles, profiles, entries) lives in files, validated at build time, never hard-coded in components. A bad file should fail the build with a message that names it. Interface text (labels, short messages) stays with its component.
- Refer to people without guessing their pronouns.
