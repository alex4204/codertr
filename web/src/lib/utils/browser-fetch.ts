import type { ApiResponse } from "@/lib/types/api";

// The browser's fetch to this app's own Route Handlers, which pass FastAPI's
// envelope through. Like apiFetch, it never throws: network failures and
// malformed responses come back in the same shape, and Retry-After is added
// to the error. Client-side fetch is the exception in this app, for reads a
// Server Component can't do (the room during a live call, dropdowns that
// depend on a choice).
const failure = (code: string, message: string): ApiResponse<never> => ({
    success: false,
    data: null,
    error: { code, message },
});

const browserFetch = async <T>(
    url: string,
    init?: RequestInit,
): Promise<ApiResponse<T>> => {
    const response = await fetch(url, { cache: "no-store", ...init }).catch(
        () => null,
    );
    if (!response)
        return failure(
            "network_error",
            "We couldn't reach the service. Please try again.",
        );
    const body: ApiResponse<T> | null = await response.json().catch(() => null);
    if (typeof body?.success !== "boolean")
        return failure(
            "invalid_response",
            "The service returned an unexpected response. Please try again.",
        );
    const retryAfter = Number(response.headers.get("retry-after"));
    return body.success || !(retryAfter > 0)
        ? body
        : { ...body, error: { ...body.error, retryAfter } };
};

export { browserFetch };
