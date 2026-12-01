import type { ReviewPageSize } from "@/lib/types/reviews";

// The reviews list's address for a page and page size, leaving out the
// defaults (page 1, 10 a page).
const reviewsPageHref = (page: number, perPage: ReviewPageSize) => {
    const params = new URLSearchParams();
    if (page > 1) params.set("page", String(page));
    if (perPage !== 10) params.set("per_page", String(perPage));
    const query = params.toString();
    return query ? `/reviews?${query}` : "/reviews";
};

// How many pages `total` reviews fill, at least one.
const lastReviewsPage = (total: number, perPage: ReviewPageSize) =>
    Math.max(1, Math.ceil(total / perPage));

export { reviewsPageHref, lastReviewsPage };
