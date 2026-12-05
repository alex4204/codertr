import "server-only";

import type { ApiResponse } from "@/lib/types/api";

// A Route Handler's answer to the browser: FastAPI's envelope with its HTTP
// status, never cached. The `status` apiFetch added stays out of the body,
// and `retryAfter` goes back as the header it came from.
const toRouteResponse = ({ success, data, error }: ApiResponse<unknown>) => {
    if (success)
        return Response.json(
            { success, data, error },
            { headers: { "Cache-Control": "no-store" } },
        );
    const { status = 502, retryAfter, ...rest } = error;
    return Response.json(
        { success, data, error: rest },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
                ...(retryAfter && { "Retry-After": String(retryAfter) }),
            },
        },
    );
};

// A request a Route Handler refuses before calling FastAPI.
const refused = (code: string, message: string, status: number) =>
    toRouteResponse({
        success: false,
        data: null,
        error: { code, message, status },
    });

const notFoundResponse = () => refused("not_found", "Not found.", 404);

const untrustedResponse = () =>
    refused(
        "untrusted_request",
        "This request was blocked because it didn't come from the app.",
        403,
    );

export { notFoundResponse, toRouteResponse, untrustedResponse };
