class AuthError(Exception):
    """Safe authentication failure translated at the HTTP boundary."""

    def __init__(self, code: str, message: str, status: int = 401) -> None:
        super().__init__(message)
        self.code, self.message, self.status = code, message, status
