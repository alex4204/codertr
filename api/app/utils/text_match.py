from collections.abc import Callable

WORD_BREAKS = "/-_. "


def match_rank(text: str, query: str) -> int | None:
    """How well `query` matches `text`, ignoring case: 0 exact, 1 at the start, 2 at the start of
    a word (after one of `WORD_BREAKS`, as `login` in `feature/login`), 3 anywhere else. None when
    it does not appear."""
    text, query = text.casefold(), query.casefold()
    if text == query:
        return 0
    if text.startswith(query):
        return 1
    if any(
        text.startswith(query, index + 1) for index, char in enumerate(text) if char in WORD_BREAKS
    ):
        return 2
    return 3 if query in text else None


def best_matches[T](
    items: list[T], rank: Callable[[T], int | None], limit: int
) -> tuple[list[T], bool]:
    """Up to `limit` matching items, best rank first and otherwise in their given order, and
    whether more matched."""
    ranked = sorted(
        (score, index) for index, item in enumerate(items) if (score := rank(item)) is not None
    )
    return [items[index] for _, index in ranked[:limit]], len(ranked) > limit
