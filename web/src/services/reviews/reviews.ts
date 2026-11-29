import "server-only";

import type { CreateReviewInput, Review } from "@/lib/types/reviews";
import { apiFetch } from "@/services/api/api";

// Reviews belong to the signed-in user: apiFetch forwards the session cookie
// and FastAPI checks ownership on every call. Nothing here is cached, because
// a review's state changes during and after the call.

// GET /reviews is being added by the backend; the shape follows the API's
// collection rule (a named field).
const listReviews = () =>
    apiFetch<{ reviews: Review[] }>("/reviews", { cache: "no-store" });

const createReview = (idempotencyKey: string, input: CreateReviewInput) =>
    apiFetch<{ review: Review }>("/reviews", {
        method: "POST",
        json: input,
        headers: { "Idempotency-Key": idempotencyKey },
        cache: "no-store",
    });

const getReviewById = (reviewId: string) =>
    apiFetch<{ review: Review }>(`/reviews/${encodeURIComponent(reviewId)}`, {
        cache: "no-store",
    });

export { listReviews, createReview, getReviewById };
