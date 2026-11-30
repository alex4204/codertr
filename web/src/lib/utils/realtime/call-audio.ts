import { WavRecorder, WavStreamPlayer } from "wavtools";

// The call's audio, following ElevenLabs' Next.js example for the WebSocket
// transport: wavtools records the microphone as 24 kHz PCM16 chunks and plays
// the reviewer's PCM16 chunks in order, cut off when the user talks over it.
// wavtools loads its own audio worklets from in-memory URLs.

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

// Opens the speaker and the microphone. Call straight from the Start press:
// the player's AudioContext is created before anything else is awaited,
// because Safari only allows audio started inside the click. `onChunk`
// receives each recorded chunk.
const openCallAudio = async (onChunk: (pcm: ArrayBuffer) => void) => {
    const player = new WavStreamPlayer({ sampleRate });
    const connecting = player.connect();
    const recorder = new WavRecorder({ sampleRate });
    await connecting;
    await recorder.begin();
    // wavtools types each chunk's `mono` as an Int16Array, but at runtime it
    // is already the PCM16 ArrayBuffer the session sends, as ElevenLabs'
    // example notes.
    const record = () =>
        recorder.record(({ mono }) => onChunk(mono as unknown as ArrayBuffer));
    await record();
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
            await (muted ? recorder.pause() : record());
        },
        reviewerLevel: () => level(() => player.getFrequencies("voice")),
        userLevel: () =>
            state.muted ? 0 : level(() => recorder.getFrequencies("voice")),
        // Stops the microphone and playback for good, in the example's order.
        close: async () => {
            await recorder.quit().catch(() => true);
            player.interrupt();
            await player.context?.close?.().catch(() => undefined);
        },
    };
};

export { openCallAudio };
