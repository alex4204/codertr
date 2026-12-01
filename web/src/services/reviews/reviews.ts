import "server-only";

import type {
    CreateReviewInput,
    Review,
    ReviewList,
    ReviewResults,
} from "@/lib/types/reviews";
import { apiFetch } from "@/services/api/api";

// Reviews belong to the signed-in user: apiFetch forwards the session cookie
// and FastAPI checks ownership on every call. Nothing here is cached, because
// a review's state changes during and after the call.

// A page of the signed-in user's reviews, newest first, with how many there
// are in all and how many a user may keep.
const listReviews = (limit: number, offset = 0) =>
    apiFetch<ReviewList>("/reviews", {
        query: new URLSearchParams({
            limit: String(limit),
            offset: String(offset),
        }),
        cache: "no-store",
    });

// Each request creates a new review, so the form disables its submit button
// while one is pending.
const createReview = (input: CreateReviewInput) =>
    apiFetch<{ review: Review }>("/reviews", {
        method: "POST",
        json: input,
        cache: "no-store",
    });

const getReviewById = (reviewId: string) =>
    apiFetch<{ review: Review }>(`/reviews/${encodeURIComponent(reviewId)}`, {
        cache: "no-store",
    });

// The call's transcript, summary and the code it showed. Pending is a
// success: the summary arrives once the call has ended.
const getReviewResults = (reviewId: string) =>
    apiFetch<ReviewResults>(
        `/reviews/${encodeURIComponent(reviewId)}/results`,
        { cache: "no-store" },
    );

// Deletes the review with its call, transcript, summary and references.
// FastAPI refuses while a call is connecting or active.
const deleteReview = (reviewId: string) =>
    apiFetch<{ review_id: string }>(
        `/reviews/${encodeURIComponent(reviewId)}`,
        { method: "DELETE", cache: "no-store" },
    );

export {
    listReviews,
    createReview,
    getReviewById,
    getReviewResults,
    deleteReview,
};
