from pydantic import BaseModel

from app.integrations.github.github_models import Changes, File, TreeListing


class RepositoryOverview(BaseModel):
    """A first look at the pinned code, given to the reviewer when a call starts so it can
    answer general questions without exploring. A part GitHub could not serve is missing."""

    root: TreeListing | None
    # The main source folders found at the root, such as `src/`, by path.
    folders: dict[str, TreeListing]
    changes: Changes | None
    readme: File | None
    manifest: File | None
