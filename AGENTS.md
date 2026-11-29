# Repository guidelines

## Product and scope

- CodeRTR is a proof of concept for hands-free reviews of public GitHub repositories, branches and pull requests.
- Product name and architecture details remain provisional. Keep changes focused on the agreed flow.
- FastAPI owns application business logic and external service integrations. Next.js owns the browser experience.

## Repository organisation

- `api/`: Python FastAPI project, with its own dependencies, configuration, tests, and instructions.
- `web/`: Next.js project, with its own dependencies, configuration, tests, and instructions.
- Keep framework-specific code and tooling inside its project folder. Do not introduce an `apps/` wrapper.
- This file applies across the repository. Read the relevant project's `AGENTS.md` before changing it.
- Read [AGENTS-CONTEXT-SHARE.md](AGENTS-CONTEXT-SHARE.md) for current project state, decisions, and handoff context. Agents may continually update it to bring it in line with their current context so it can be shared easily with other agents. Keep it updated after meaningful changes, recording what is implemented versus planned and any outstanding work. Preserve other agents' relevant contributions and reconcile concurrent edits. It supplements these guidelines; current user instructions and applicable `AGENTS.md` rules take precedence.
- For review work, read the [review API contract](AGENTS-CONTEXT-SHARE.md#review-api-contract) and [task list](AGENTS-CONTEXT-SHARE.md#next-work) in the shared context.
- Add deeper `AGENTS.md` files only when a directory needs distinct guidance. Add `SKILL.md` files only for a concrete reusable workflow; do not create placeholders.
- Automatically update `AGENTS-CONTEXT-SHARE.md` before finishing meaningful work; do not wait for the user to request it. Record changes, verification results, limitations and the next actionable work. Keep cross-project contracts and plans in that file.
- For authentication work, read the [GitHub sign-in contract](AGENTS-CONTEXT-SHARE.md#github-sign-in-contract). FastAPI owns GitHub OAuth and PostgreSQL-backed cookie sessions.

## Working practices

- Explain every complex regular expression with a nearby comment describing its purpose, matching rules, and important edge cases. Prefer plain string operations where they are clearer.
- Prefer straightforward, cohesive modules and small changes over speculative abstractions.
- Keep business rules in the API; avoid duplicating them in the frontend.
- Use the shared `{success, data, error}` envelope for application JSON API responses. The frontend must consume this contract consistently. Preserve meaningful HTTP statuses; keep Swagger/OpenAPI and protocol-level responses in their native formats.
- On success, `success` is true, `data` is an object, and `error` is null. Wrap collections in named fields such as `data.jobs`. On failure, `success` is false, `data` is null, and `error` is `{code, message}`. Error codes are stable application identifiers, never HTTP status strings; clients branch on codes, not human-readable messages.
- Document setup commands and environment variables when introducing dependencies.
- Never commit secrets, local environment files, virtual environments, generated builds, or user transcripts.
- Validate external inputs and enforce authentication and resource ownership when protected features are added.
- Run the relevant project's formatting, lint, type, and test checks. Report any checks that could not run.
- Add tests for meaningful behaviour and failure paths. Mock external services in automated tests.
- Do not add integrations, infrastructure, or dependencies before a feature needs them.
