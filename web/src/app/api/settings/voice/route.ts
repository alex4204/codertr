import { toRouteResponse } from "@/services/api/route-response";
import { getSettings, listVoices } from "@/services/settings/settings";

// What the Settings window's voice section needs when it opens: the voices
// offered and the user's saved one. A failure of either is passed on.
const GET = async () => {
    const [voices, settings] = await Promise.all([listVoices(), getSettings()]);
    if (!voices.success) return toRouteResponse(voices);
    if (!settings.success) return toRouteResponse(settings);
    return toRouteResponse({
        success: true,
        data: { voices: voices.data.voices, voice: settings.data.voice },
        error: null,
    });
};

export { GET };
