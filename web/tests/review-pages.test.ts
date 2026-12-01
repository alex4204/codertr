import { afterEach, expect, test, vi } from "vitest";

import ReviewsPage from "@/app/(site)/reviews/(list)/page";
import { reviewListParamsSchema } from "@/lib/types/reviews";
import {
    lastReviewsPage,
    reviewsPageHref,
} from "@/lib/utils/reviews/review-pages";

// redirect() ends a render by throwing; the tests see where it was going.
vi.mock("next/navigation", () => ({
    redirect: (url: string) => {
        throw new Error(`redirect:${url}`);
    },
}));
vi.mock("@/services/auth/session", () => ({ verifySession: vi.fn() }));

afterEach(() => {
    vi.unstubAllGlobals();
});

const listPage = (total: number) => {
    const fetch = vi.fn(() =>
        Promise.resolve(
            Response.json({
                success: true,
                data: { reviews: [], total, max_reviews: 30 },
                error: null,
            }),
        ),
    );
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const open = (params: Record<string, string>) =>
    ReviewsPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve(params),
    } as PageProps<"/reviews">);

test("reads the page and size, falling back to the first page of 10", () => {
    expect(reviewListParamsSchema.parse({ page: "2", per_page: "20" })).toEqual(
        { page: 2, per_page: 20 },
    );
    expect(reviewListParamsSchema.parse({ page: "0", per_page: "15" })).toEqual(
        { page: 1, per_page: 10 },
    );
    expect(reviewListParamsSchema.parse({})).toEqual({ page: 1, per_page: 10 });
});

test("links pages without the defaults, and counts at least one page", () => {
    expect(reviewsPageHref(1, 10)).toBe("/reviews");
    expect(reviewsPageHref(3, 20)).toBe("/reviews?page=3&per_page=20");
    expect(lastReviewsPage(0, 10)).toBe(1);
    expect(lastReviewsPage(21, 10)).toBe(3);
});

test("asks the API for the page's slice of reviews", async () => {
    const fetch = listPage(25);
    await open({ page: "2", per_page: "20" });
    const [url] = fetch.mock.calls.at(-1) as unknown as [URL];
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("offset")).toBe("20");
});

test("goes to the last page when the page is past the end", async () => {
    listPage(20);
    await expect(open({ page: "3" })).rejects.toThrow(
        "redirect:/reviews?page=2",
    );
});
