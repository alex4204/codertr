import type { ApiResponse } from "@/lib/types/api";
import type {
    Changes,
    FileDiff,
    FileReference,
    Highlight,
    Review,
    ReviewEnd,
    ReviewFile,
    ReviewResults,
    ReviewStart,
    SearchMatch,
    Side,
    TreeListing,
} from "@/lib/types/reviews";

// The browser's calls to one review's endpoints, through the review Route
// Handler (src/app/api/reviews/[id]/[...path]/route.ts). Client-side fetch is
// the exception in this app: the viewer and the reviewer's tools read code
// on demand during a live call, which a Server Component can't do. Like
// apiFetch, every call resolves to the envelope and never throws.

const failure = (code: string, message: string): ApiResponse<never> => ({
    success: false,
    data: null,
    error: { code, message },
});

const request = async <T>(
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

const reviewClient = (reviewId: string) => {
    const base = `/api/reviews/${encodeURIComponent(reviewId)}`;
    const read = <T>(endpoint: string, query: Record<string, string> = {}) =>
        request<T>(`${base}/${endpoint}?${new URLSearchParams(query)}`);
    const write = <T>(endpoint: string, body?: unknown) =>
        request<T>(`${base}/${endpoint}`, {
            method: "POST",
            ...(body !== undefined && {
                body: JSON.stringify(body),
                headers: { "Content-Type": "application/json" },
            }),
        });

    return {
        tree: (path = "") => read<TreeListing>("tree", path ? { path } : {}),
        file: (path: string, side: Side = "head") =>
            read<{ file: ReviewFile }>("file", { path, side }),
        search: (q: string) =>
            read<{ matches: SearchMatch[] }>("search", { q }),
        changes: () => read<Changes>("changes"),
        diff: (path: string) => read<FileDiff>("diff", { path }),
        results: () => read<ReviewResults>("results"),
        start: () => write<ReviewStart>("start"),
        connected: () => write<{ review: Review }>("connected"),
        end: (body: ReviewEnd) => write<{ review: Review }>("end", body),
        reference: (highlight: Highlight) =>
            write<{ reference: FileReference }>("references", highlight),
    };
};

type ReviewClient = ReturnType<typeof reviewClient>;

export { reviewClient, type ReviewClient };
