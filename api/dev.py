"""Start the local CodeRTR API on port 8080."""

from pathlib import Path

import uvicorn


def main() -> None:
    uvicorn.run(
        "app.main:create_app",
        factory=True,
        reload=True,
        reload_dirs=[str(Path(__file__).resolve().parent / "app")],
        host="127.0.0.1",
        port=8080,
        # The app applies X-Forwarded-For itself, trusting only TRUSTED_PROXY_IPS.
        proxy_headers=False,
    )


if __name__ == "__main__":
    main()
