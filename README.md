# CodeRTR

A proof of concept for hands-free reviews of public GitHub repositories, branches and pull requests.

- [`api/`](api/README.md): FastAPI backend.
- [`web/`](web/README.md): Next.js frontend for voice reviews.

Each project owns its dependencies and configuration. Shared contributor guidance lives in [AGENTS.md](AGENTS.md); each project also has its own instructions.

The [shared project context](AGENTS-CONTEXT-SHARE.md) describes the current status and remaining work. API contracts are in [auth](api/app/routes/auth/AGENTS.md) and [reviews](api/app/routes/reviews/AGENTS.md).

## Database (local)

PostgreSQL 17 stores FastAPI users, sessions and reviews. Run Compose from the repository root.

```
docker compose up -d --wait   # start (data persists in codertr_db-data)
docker compose stop           # stop, keeping data
docker compose down -v        # stop and delete all data
```

The local user, password and database default to `codertr` on localhost port 5432. To override them, copy `.env.example` to `.env` in the repository root and match the values in `api/.env`. On a new database, run `uv run alembic upgrade head` from `api/`.

## VS Code

Open `codertr.code-workspace` with **File > Open Workspace from File**. This opens one window with separate `repository`, `api`, and `web` roots. The repository root keeps shared files accessible.

The API folder's VS Code settings point Python to `api/.venv`, enable pytest discovery, and activate the selected environment in new terminals. Install the recommended Python, Pylance, and Ruff extensions when prompted. Run `uv sync --locked` from `api/` first if its virtual environment does not exist.

If VS Code previously saved a different interpreter, open a Python file inside `api/`, run **Python: Select Interpreter**, and choose `api/.venv/Scripts/python.exe` on Windows (`api/.venv/bin/python` on macOS/Linux). The default interpreter setting does not override a previously saved selection. Create a new terminal afterward.

For backend setup, development commands, and quality checks, see the [API README](api/README.md). The backend uses port **8080** and the frontend uses **3000**.
