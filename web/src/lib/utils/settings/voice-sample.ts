// A voice's sample, from this app's preview Route Handler (the sample host
// allows no cross-origin reads, which decoding the whole clip needs).
const voiceSampleUrl = (voiceId: string) =>
    `/api/settings/voice/${encodeURIComponent(voiceId)}/preview`;

export { voiceSampleUrl };
