"""Start the local CodeRTR API on port 8080."""

from copy import deepcopy
from pathlib import Path

import uvicorn
from uvicorn.config import LOGGING_CONFIG

# Uvicorn's own logging, plus the app's loggers (app.*) at INFO with their name and time.
LOG_CONFIG = deepcopy(LOGGING_CONFIG)
LOG_CONFIG["formatters"]["app"] = {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}
LOG_CONFIG["handlers"]["app"] = {
    "class": "logging.StreamHandler",
    "formatter": "app",
    "stream": "ext://sys.stderr",
}
LOG_CONFIG["loggers"]["app"] = {"handlers": ["app"], "level": "INFO", "propagate": False}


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
        log_config=LOG_CONFIG,
    )


if __name__ == "__main__":
    main()
