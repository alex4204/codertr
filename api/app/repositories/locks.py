"""Keys for PostgreSQL transaction-level advisory locks.

An advisory lock is named by two integers and released when its transaction ends. The first
integer says what the lock guards, so locks for different jobs can never collide; the second
picks the instance, such as one owner."""

# Every call start, so the count of reserved call slots and the daily voice budget stay exact.
CALL_SLOTS = 1
# One owner's review creations, so their review count stays exact. Keyed by owner.
REVIEW_CREATION = 2
