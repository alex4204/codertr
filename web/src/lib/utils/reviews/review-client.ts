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
import { browserFetch } from "@/lib/utils/browser-fetch";

// The browser's calls to one review's endpoints, through the review Route
// Handler (src/app/api/reviews/[id]/[...path]/route.ts): the viewer and the
// reviewer's tools read code on demand during a live call.
const reviewClient = (reviewId: string) => {
    const base = `/api/reviews/${encodeURIComponent(reviewId)}`;
    const read = <T>(endpoint: string, query: Record<string, string> = {}) =>
        browserFetch<T>(`${base}/${endpoint}?${new URLSearchParams(query)}`);
    const write = <T>(endpoint: string, body?: unknown) =>
        browserFetch<T>(`${base}/${endpoint}`, {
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

export { reviewClient };
