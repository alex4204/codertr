import {
    notFoundResponse,
    toRouteResponse,
} from "@/services/api/route-response";
import { listVoices } from "@/services/settings/settings";

// One voice's sample, fetched here and passed on from this app's origin. The
// sample host sends no CORS headers (and labels the files text/plain), so the
// browser couldn't read the audio itself to decode it and know its exact
// length. Only a voice the API offers can be fetched, so this is never an
// open proxy.
const GET = async (
    _request: Request,
    { params }: RouteContext<"/api/settings/voice/[id]/preview">,
) => {
    const { id } = await params;
    const voices = await listVoices();
    if (!voices.success) return toRouteResponse(voices);
    const url = voices.data.voices.find(
        (voice) => voice.id === id,
    )?.preview_url;
    if (!url) return notFoundResponse();

    const sample = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!sample?.ok || !sample.body) return notFoundResponse();

    return new Response(sample.body, {
        headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "private, max-age=86400",
        },
    });
};

export { GET };
