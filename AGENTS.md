# Repository guidelines

## Product and scope

- CodeRTR is a proof of concept for hands-free reviews of GitHub repositories, branches and pull requests: any public repository, and private ones the user can read through the GitHub App.
- Product name and architecture details remain provisional. Keep changes focused on the agreed flow.
- FastAPI owns application business logic and external service integrations. Next.js owns the browser experience.

## Repository organisation

- `api/`: Python FastAPI project, with its own dependencies, configuration, tests, and instructions.
- `web/`: Next.js project, with its own dependencies, configuration, tests, and instructions.
- Keep framework-specific code and tooling inside its project folder. Do not introduce an `apps/` wrapper.
- This file applies across the repository. Read the relevant project's `AGENTS.md` before changing it.
- Read [AGENTS-CONTEXT-SHARE.md](AGENTS-CONTEXT-SHARE.md) and run `git log --oneline -20` before starting. The context file holds current state, next work and known issues; git holds history. Current user instructions and applicable `AGENTS.md` rules take precedence over it.
- Cross-project contracts live in the `AGENTS.md` beside the routes that implement them: the [GitHub sign-in contract](api/app/routes/auth/AGENTS.md), the [repository picker contract](api/app/routes/github/AGENTS.md), the [review API contract](api/app/routes/reviews/AGENTS.md), which includes the Realtime tools, and the [user settings contract](api/app/routes/user_settings/AGENTS.md). Keep permanent documentation in `AGENTS.md` files in the relevant folder; do not add a `docs` folder or other standalone documents. FastAPI owns GitHub OAuth and PostgreSQL-backed cookie sessions.
- Commit each finished piece of work on its own, with a message that says what changed and why, plus any checks that could not run. Change a contract `AGENTS.md` in the same commit as the code that changes the contract.
- Update `AGENTS-CONTEXT-SHARE.md` only when status, next work, a known issue or the local setup changes. Replace outdated text instead of appending dated notes or verification logs.
- Add deeper `AGENTS.md` files only when a directory needs distinct guidance. Add `SKILL.md` files only for a concrete reusable workflow; do not create placeholders.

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
