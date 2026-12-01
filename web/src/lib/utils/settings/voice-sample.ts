// A voice's sample, fully decoded, from this app's preview Route Handler.
// Decoding the whole clip gives its exact length, which an MP3's own header
// often doesn't (browsers estimate it for variable-bitrate files).
const loadVoiceSample = async (context: AudioContext, voiceId: string) => {
    const response = await fetch(
        `/api/settings/voice/${encodeURIComponent(voiceId)}/preview`,
    );
    if (!response.ok) throw new Error("The sample couldn't be loaded.");
    return context.decodeAudioData(await response.arrayBuffer());
};

export { loadVoiceSample };
