import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReviewOverview } from "@/components/reviews/review-overview";
import { ErrorAlert } from "@/components/ui/error-alert";
import { reviewParamsSchema } from "@/lib/types/reviews";
import { verifySession } from "@/services/auth/session";
import { getReviewById } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "Review" };

// Two outcomes: an id that can't be a review is not found, or the page
// renders. A review that can't be loaded (someone else's, or the API being
// down) is shown inline.
const ReviewPage = async ({ params }: PageProps<"/reviews/[id]">) => {
    await verifySession();
    const parsed = reviewParamsSchema.safeParse(await params);
    if (!parsed.success) notFound();

    const result = await getReviewById(parsed.data.id);

    return (
        <div className="mx-auto max-w-3xl space-y-8">
            <h1 className="text-4xl font-semibold tracking-tight text-balance">
                Review.
            </h1>
            {result.success ? (
                <ReviewOverview review={result.data.review} />
            ) : (
                <ErrorAlert
                    title="This review couldn't be loaded"
                    message={result.error.message}
                    retryHref="/reviews"
                />
            )}
        </div>
    );
};

export default ReviewPage;

export { metadata };
