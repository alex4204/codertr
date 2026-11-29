class NotConfiguredError(RuntimeError):
    """The required provider credentials are absent."""


class TokenRequestError(RuntimeError):
    """Provider authorization failed or returned an unusable token."""
