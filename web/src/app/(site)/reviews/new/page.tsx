import type { Metadata } from "next";

import { NewReviewForm } from "@/components/reviews/new-review-form";
import { ReviewLimitNotice } from "@/components/reviews/review-limit-notice";
import { verifySession } from "@/services/auth/session";
import { listRepositories } from "@/services/github/github";
import { listReviews } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "New review" };

// The new-review form, with the user's repositories for its dropdowns. If
// they can't be listed, the form explains why and keeps the URL fields. When
// every review the user may keep is used, a notice replaces the form. If the
// count can't be read, the form shows and the API still enforces the limit.
const NewReviewPage = async () => {
    await verifySession();
    const [repositories, reviews] = await Promise.all([
        listRepositories(),
        listReviews(1),
    ]);

    return reviews.success && reviews.data.total >= reviews.data.max_reviews ? (
        <ReviewLimitNotice maxReviews={reviews.data.max_reviews} />
    ) : (
        <NewReviewForm repositories={repositories} />
    );
};

export default NewReviewPage;

export { metadata };
