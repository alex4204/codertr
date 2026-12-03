import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReviewListPage } from "@/components/reviews/review-list-page";
import { ReviewPagination } from "@/components/reviews/review-pagination";
import { ErrorAlert } from "@/components/ui/error-alert";
import { reviewListParamsSchema } from "@/lib/types/reviews";
import {
    lastReviewsPage,
    reviewsPageHref,
} from "@/lib/utils/reviews/review-pages";
import { verifySession } from "@/services/auth/session";
import { listReviews } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "Reviews" };

// The signed-in home: one page of reviews (ReviewListPage, with the usage,
// selection and actions above it), and the page options once there are more
// than fit on the smallest page. A page past the
// end (after deleting its last review, say) goes to the last page. A list
// that can't be loaded is shown inline, under the layout's heading.
const Page = async ({ searchParams }: PageProps<"/reviews">) => {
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
            <ReviewListPage
                reviews={reviews}
                total={total}
                maxReviews={maxReviews}
            />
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

export default Page;

export { metadata };
