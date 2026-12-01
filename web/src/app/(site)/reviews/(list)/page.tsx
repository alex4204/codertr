import { PlusIcon } from "@heroicons/react/24/outline";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReviewList } from "@/components/reviews/review-list";
import { ReviewPagination } from "@/components/reviews/review-pagination";
import { LinkButton } from "@/components/ui/button/link-button";
import { ErrorAlert } from "@/components/ui/error-alert";
import { reviewListParamsSchema } from "@/lib/types/reviews";
import {
    lastReviewsPage,
    reviewsPageHref,
} from "@/lib/utils/reviews/review-pages";
import { verifySession } from "@/services/auth/session";
import { listReviews } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "Reviews" };

// The signed-in home: one page of reviews, how many of the allowed reviews
// are used beside New review (disabled when every one is used), and the page
// options once there are more than fit on the smallest page. A page past the
// end (after deleting its last review, say) goes to the last page. A list
// that can't be loaded is shown inline, under the layout's heading.
const ReviewsPage = async ({ searchParams }: PageProps<"/reviews">) => {
    await verifySession();
    const { page, per_page: perPage } = reviewListParamsSchema.parse(
        await searchParams,
    );
    const result = await listReviews(perPage, (page - 1) * perPage);
    if (!result.success)
        return (
            <ErrorAlert
                title="Your reviews couldn't be loaded"
                message={result.error.message}
                retryHref="/reviews"
            />
        );

    const { reviews, total, max_reviews: maxReviews } = result.data;
    const lastPage = lastReviewsPage(total, perPage);
    if (page > lastPage) redirect(reviewsPageHref(lastPage, perPage));

    return (
        <div className="space-y-6">
            {total > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="text-muted-foreground">
                        {total} of {maxReviews} reviews used.
                        {total >= maxReviews &&
                            " Delete a review to start a new one."}
                    </p>
                    <LinkButton
                        href="/reviews/new"
                        isDisabled={total >= maxReviews}
                    >
                        <PlusIcon aria-hidden="true" />
                        New review
                    </LinkButton>
                </div>
            )}
            <ReviewList reviews={reviews} />
            {total > 10 && (
                <ReviewPagination
                    page={page}
                    lastPage={lastPage}
                    perPage={perPage}
                />
            )}
        </div>
    );
};

export default ReviewsPage;

export { metadata };
