import { afterEach, describe, expect, test, vi } from "vitest";

import {
    createReviewAction,
    deleteReviewAction,
} from "@/app/(site)/reviews/actions";
import { createReviewFormSchema, type Review } from "@/lib/types/reviews";
import { describeTarget } from "@/lib/utils/reviews/describe-review";
import { getReviewResults, listReviews } from "@/services/reviews/reviews";

// redirect() ends a server action by throwing; the tests see where it was
// going.
vi.mock("next/navigation", () => ({
    redirect: (url: string) => {
        throw new Error(`redirect:${url}`);
    },
}));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

const reviewId = "7d1f3c52-8a4e-4b9a-9f0e-2c6d5b8a1e33";
const sha = "a".repeat(40);

const respondWith = (response: Response) => {
    const fetch = vi.fn(() => Promise.resolve(response));
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const envelope = (data: unknown, status = 200) =>
    Response.json({ success: true, data, error: null }, { status });

const failed = (code: string, message: string, status: number) =>
    Response.json(
        { success: false, data: null, error: { code, message } },
        { status },
    );

const form = (fields: Record<string, string>) => {
    const data = new FormData();
    Object.entries(fields).forEach(([name, value]) => data.set(name, value));
    return data;
};

const lastRequest = (fetch: ReturnType<typeof respondWith>) =>
    fetch.mock.calls.at(-1) as unknown as [URL, RequestInit];

const review = (target: Partial<Review["target"]>): Review => ({
    id: reviewId,
    repo: {
        owner: "acme",
        name: "api",
        full_name: "acme/api",
        description: null,
        language: "TypeScript",
        default_branch: "main",
        commit_sha: sha,
        html_url: "https://github.com/acme/api",
    },
    target: {
        mode: "repo",
        head: { repo_full_name: "acme/api", commit_sha: sha },
        ...target,
    },
    state: "ready",
    created_at: "2026-11-25T10:00:00Z",
    started_at: null,
    ended_at: null,
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("createReviewFormSchema", () => {
    test("accepts each mode with its own fields", () => {
        expect(
            createReviewFormSchema.safeParse({
                mode: "repo",
                repo_url: " https://github.com/acme/api ",
            }).data,
        ).toEqual({
            mode: "repo",
            repo_url: "https://github.com/acme/api",
        });
        expect(
            createReviewFormSchema.safeParse({
                mode: "pull_request",
                pull_request_url: "https://github.com/acme/api/pull/42",
            }).success,
        ).toBe(true);
    });

    test("leaves an empty base branch out, so the API uses the default", () => {
        const parsed = createReviewFormSchema.safeParse({
            mode: "branch",
            repo_url: "https://github.com/acme/api",
            head_branch: "feature/login",
            base_branch: "  ",
        });
        expect(parsed.data).toMatchObject({ head_branch: "feature/login" });
        expect(parsed.data).not.toHaveProperty("base_branch", "  ");
        expect(
            parsed.data && "base_branch" in parsed.data
                ? parsed.data.base_branch
                : undefined,
        ).toBeUndefined();
    });

    test("rejects a missing field or an unknown mode", () => {
        expect(
            createReviewFormSchema.safeParse({
                mode: "branch",
                repo_url: "https://github.com/acme/api",
                head_branch: "",
            }).success,
        ).toBe(false);
        expect(
            createReviewFormSchema.safeParse({
                mode: "commit",
            }).success,
        ).toBe(false);
    });
});

describe("createReviewAction", () => {
    test("creates the review and opens it", async () => {
        const fetch = respondWith(envelope({ review: review({}) }, 201));
        await expect(
            createReviewAction(
                null,
                form({
                    mode: "repo",
                    repo_url: "https://github.com/acme/api",
                }),
            ),
        ).rejects.toThrow(`redirect:/reviews/${reviewId}`);
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe("/reviews");
        expect(init.method).toBe("POST");
        expect(JSON.parse(String(init.body))).toEqual({
            mode: "repo",
            repo_url: "https://github.com/acme/api",
        });
        expect(new Headers(init.headers).has("Idempotency-Key")).toBe(false);
    });

    test("shows the API's message when the target can't be reviewed", async () => {
        respondWith(
            failed("repo_not_found", "That repository wasn't found", 404),
        );
        await expect(
            createReviewAction(
                null,
                form({
                    mode: "repo",
                    repo_url: "https://github.com/acme/private",
                }),
            ),
        ).resolves.toEqual({
            message: "That repository wasn't found",
            retryAfter: undefined,
        });
    });

    const repoForm = () =>
        form({ mode: "repo", repo_url: "https://github.com/acme/api" });

    test("passes on how long to wait when GitHub is rate limited", async () => {
        const busy = failed("github_rate_limited", "GitHub is busy", 429);
        busy.headers.set("Retry-After", "60");
        respondWith(busy);
        await expect(createReviewAction(null, repoForm())).resolves.toEqual({
            message: "GitHub is busy",
            retryAfter: 60,
        });
    });

    test("says when every review is used, so the form can link to the list", async () => {
        respondWith(
            failed("review_limit_reached", "You have 30 reviews.", 409),
        );
        await expect(createReviewAction(null, repoForm())).resolves.toEqual({
            message: "You have 30 reviews.",
            retryAfter: undefined,
            isFull: true,
        });
    });

    test("never calls the API for an invalid form", async () => {
        const fetch = respondWith(envelope({}));
        const state = await createReviewAction(
            null,
            form({ mode: "pull_request" }),
        );
        expect(state?.message).toBeTruthy();
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe("listReviews", () => {
    test("reads the signed-in user's reviews without caching", async () => {
        const page = { reviews: [], total: 12, max_reviews: 30 };
        const fetch = respondWith(envelope(page));
        await expect(listReviews(10, 10)).resolves.toMatchObject({
            success: true,
            data: page,
        });
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe("/reviews");
        expect(url.searchParams.get("limit")).toBe("10");
        expect(url.searchParams.get("offset")).toBe("10");
        expect(init.cache).toBe("no-store");
    });
});

describe("describeTarget", () => {
    test("names the pull request, or the pinned commit", () => {
        expect(
            describeTarget(
                review({ mode: "pull_request", pull_request_number: 42 }),
            ),
        ).toBe("Pull request #42");
        expect(describeTarget(review({ mode: "branch" }))).toBe(
            "Branch at aaaaaaa",
        );
        expect(describeTarget(review({}))).toBe("Whole repo at aaaaaaa");
    });
});

describe("review results", () => {
    test("reads the results without caching", async () => {
        const fetch = respondWith(envelope({ final: false }));
        await getReviewResults(reviewId);
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe(`/reviews/${reviewId}/results`);
        expect(init.cache).toBe("no-store");
    });
});

describe("deleteReviewAction", () => {
    const deleteForm = () => form({ review_id: reviewId });

    test("deletes the review and goes back to the refreshed list", async () => {
        const fetch = respondWith(envelope({ review_id: reviewId }));
        await expect(deleteReviewAction(null, deleteForm())).rejects.toThrow(
            "redirect:/reviews",
        );
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe(`/reviews/${reviewId}`);
        expect(init.method).toBe("DELETE");
        expect(revalidatePath).toHaveBeenCalledWith("/reviews");
    });

    test("treats a review that is already gone as deleted", async () => {
        respondWith(failed("review_not_found", "Review not found", 404));
        await expect(deleteReviewAction(null, deleteForm())).rejects.toThrow(
            "redirect:/reviews",
        );
    });

    test("stays put with the reason during a call", async () => {
        respondWith(
            failed("review_in_progress", "End the call before deleting", 409),
        );
        await expect(deleteReviewAction(null, deleteForm())).resolves.toEqual({
            message: "End the call before deleting",
        });
    });

    test("never calls the API without a valid review id", async () => {
        const fetch = respondWith(envelope({}));
        await expect(
            deleteReviewAction(null, form({ review_id: "nope" })),
        ).resolves.toEqual({ message: "That review doesn't exist." });
        expect(fetch).not.toHaveBeenCalled();
    });
});
