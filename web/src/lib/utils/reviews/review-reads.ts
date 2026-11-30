import type { ApiResponse } from "@/lib/types/api";
import type { Side } from "@/lib/types/reviews";
import type { ReviewClient } from "@/lib/utils/reviews/review-client";

// A review's code reads, each made once. Every revision is pinned when the
// review is created, so a file, folder, change list or diff never changes for
// that review and can be kept for the page's lifetime. The viewer and the
// reviewer's tools share these, so a file the reviewer read opens instantly.
// Failures aren't kept, so the next read tries again. Search isn't kept:
// GitHub's search isn't pinned.
const reviewReads = (client: ReviewClient) => {
    const kept = new Map<string, Promise<ApiResponse<unknown>>>();
    const once = <T>(
        key: string,
        read: () => Promise<ApiResponse<T>>,
    ): Promise<ApiResponse<T>> => {
        const existing = kept.get(key) as Promise<ApiResponse<T>> | undefined;
        if (existing) return existing;
        const pending = read().then((result) => {
            if (!result.success) kept.delete(key);
            return result;
        });
        kept.set(key, pending);
        return pending;
    };

    return {
        tree: (path = "") => once(`tree:${path}`, () => client.tree(path)),
        file: (path: string, side: Side = "head") =>
            once(`file:${side}:${path}`, () => client.file(path, side)),
        changes: () => once("changes", () => client.changes()),
        diff: (path: string) => once(`diff:${path}`, () => client.diff(path)),
        search: (query: string) => client.search(query),
    };
};

type ReviewReads = ReturnType<typeof reviewReads>;

export { reviewReads, type ReviewReads };
