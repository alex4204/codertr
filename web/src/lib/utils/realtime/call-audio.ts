// The call's audio, with `wavtools` as ElevenLabs recommends for the
// WebSocket transport: the microphone recorded as 24 kHz PCM16 chunks, and
// the reviewer's PCM16 chunks played back in order, cut off when the user
// talks over it. wavtools loads its own audio worklets from in-memory URLs.
// It is imported on first use, in the browser only.

// Mean of a frequency analysis, 0–1, for the orb and the speaking ring.
// wavtools throws when asked before it is ready or after it closed, which
// reads as silence.
const level = (analyse: () => { values: Float32Array }) => {
    try {
        const { values } = analyse();
        return values.length === 0
            ? 0
            : values.reduce((sum, value) => sum + value, 0) / values.length;
    } catch {
        return 0;
    }
};

const sampleRate = 24_000;

// Opens the microphone and the speaker. Call from the Start press, so the
// browser allows audio to play. `onChunk` receives each recorded chunk.
const openCallAudio = async (onChunk: (pcm: ArrayBuffer) => void) => {
    const { WavRecorder, WavStreamPlayer } = await import("wavtools");
    const player = new WavStreamPlayer({ sampleRate });
    const recorder = new WavRecorder({ sampleRate });
    await player.connect();
    await recorder.begin();
    await recorder.record(({ mono }) => onChunk(mono.buffer as ArrayBuffer));
    const state = { muted: false };

    return {
        // Queues one of the reviewer's audio chunks.
        play: (pcm: ArrayBuffer, responseId: string) =>
            player.add16BitPCM(pcm, responseId),
        // Stops the reviewer mid-sentence, when the user talks over it.
        interrupt: () => player.interrupt(),
        // Pauses or resumes recording; muted audio is never sent.
        setMuted: async (muted: boolean) => {
            state.muted = muted;
            await (muted
                ? recorder.pause()
                : recorder.record(({ mono }) =>
                      onChunk(mono.buffer as ArrayBuffer),
                  ));
        },
        reviewerLevel: () => level(() => player.getFrequencies("voice")),
        userLevel: () =>
            state.muted ? 0 : level(() => recorder.getFrequencies("voice")),
        // Stops the microphone and playback for good.
        close: async () => {
            player.interrupt();
            await recorder.quit().catch(() => true);
            await player.context?.close?.().catch(() => undefined);
        },
    };
};

type CallAudio = Awaited<ReturnType<typeof openCallAudio>>;

export { openCallAudio, type CallAudio };
