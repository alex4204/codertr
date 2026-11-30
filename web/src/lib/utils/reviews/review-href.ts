import { finalReviewStateSchema, type Review } from "@/lib/types/reviews";

// Where a review opens: its results once the call is over, otherwise its
// room. Linking finished reviews straight to their results skips the room's
// redirect and its loading screen.
const reviewHref = (review: Pick<Review, "id" | "state">) =>
    finalReviewStateSchema.safeParse(review.state).success
        ? `/reviews/${review.id}/results`
        : `/reviews/${review.id}`;

export { reviewHref };
