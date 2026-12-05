from datetime import UTC, datetime
from uuid import UUID

from app.services.user.user_models import UpdateSettings, UserSettings, Voice
from app.utils.errors import AppError
from app.utils.transaction import Transaction, TransactionFactory

PREVIEWS = "https://storage.googleapis.com/eleven-public-prod/premade/voices"

# ElevenLabs built-in voices, which every plan can use without a voice slot. Voice Library
# voices must be added to the account first, or issuing a credential with them fails.
VOICES = (
    Voice(
        id="nPczCjzI2devNBz1zQrb",
        name="Brian",
        description="American, male. Deep, resonant and comforting.",
        preview_url=f"{PREVIEWS}/nPczCjzI2devNBz1zQrb/2dd3e72c-4fd3-42f1-93ea-abc5d4e5aa1d.mp3",
    ),
    Voice(
        id="Xb7hH8MSUJpSbSDYk0k2",
        name="Alice",
        description="British, female. A clear, engaging educator.",
        preview_url=f"{PREVIEWS}/Xb7hH8MSUJpSbSDYk0k2/d10f7534-11f6-41fe-a012-2de1e482d336.mp3",
    ),
    Voice(
        id="IKne3meq5aSn9XLyUdCD",
        name="Charlie",
        description="Australian, male. Deep, confident and energetic.",
        preview_url=f"{PREVIEWS}/IKne3meq5aSn9XLyUdCD/102de6f2-22ed-43e0-a1f1-111fa75c5481.mp3",
    ),
)
VOICE_IDS = frozenset(voice.id for voice in VOICES)


class UserService:
    """Each user's own settings, starting with the voice the reviewer speaks with."""

    def __init__(self, *, transaction: TransactionFactory, default_voice: str) -> None:
        if default_voice not in VOICE_IDS:
            raise ValueError("ELEVENLABS_REALTIME_VOICE must be the ID of an offered voice")
        self._transaction = transaction
        self._default_voice = default_voice

    @property
    def default_voice(self) -> str:
        """The voice a user gets until they choose one."""
        return self._default_voice

    async def get_settings(self, owner: UUID) -> UserSettings:
        async with self._transaction() as tx:
            return UserSettings(voice=await self.find_voice(tx, owner))

    async def update_settings(self, owner: UUID, update: UpdateSettings) -> UserSettings:
        if update.voice not in VOICE_IDS:
            raise AppError("invalid_voice", "Choose one of the voices on offer.", 422)
        async with self._transaction() as tx:
            await tx.user.save_voice(owner, update.voice, datetime.now(UTC))
        return UserSettings(voice=update.voice)

    async def find_voice(self, tx: Transaction, owner: UUID) -> str:
        """The owner's voice in the caller's transaction. Owners who never chose one, or chose
        one no longer offered, get the default."""
        record = await tx.user.find(owner)
        if record is not None and record.voice in VOICE_IDS:
            return record.voice
        return self._default_voice
