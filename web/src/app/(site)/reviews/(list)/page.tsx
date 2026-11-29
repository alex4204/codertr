import type { Metadata } from "next";

import { ReviewList } from "@/components/reviews/review-list";
import { ErrorAlert } from "@/components/ui/error-alert";
import { verifySession } from "@/services/auth/session";
import { listReviews } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "Reviews" };

// The signed-in home. A list that can't be loaded is shown inline, under the
// layout's heading and New review button.
const ReviewsPage = async () => {
    await verifySession();
    const result = await listReviews();

    return result.success ? (
        <ReviewList reviews={result.data.reviews} />
    ) : (
        <ErrorAlert
            title="Your reviews couldn't be loaded"
            message={result.error.message}
            retryHref="/reviews"
        />
    );
};

export default ReviewsPage;

export { metadata };
