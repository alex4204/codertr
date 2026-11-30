import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReviewOutcome } from "@/components/reviews/results/review-outcome";
import { ErrorAlert } from "@/components/ui/error-alert";
import { reviewParamsSchema } from "@/lib/types/reviews";
import {
    reviewFailureActions,
    reviewFailureTitle,
} from "@/lib/utils/reviews/review-failures";
import { verifySession } from "@/services/auth/session";
import { getReviewById, getReviewResults } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "Review results" };

// A review's results: what it reviewed, the summary and the code discussed,
// with the transcript beside them. A review that doesn't exist or is someone
// else's is not found; any other failure is shown inline.
const ReviewResultsPage = async ({
    params,
}: PageProps<"/reviews/[id]/results">) => {
    await verifySession();
    const parsed = reviewParamsSchema.safeParse(await params);
    if (!parsed.success) notFound();

    const [review, results] = await Promise.all([
        getReviewById(parsed.data.id),
        getReviewResults(parsed.data.id),
    ]);
    const failure = !review.success
        ? review.error
        : !results.success
          ? results.error
          : null;
    if (failure?.code === "review_not_found") notFound();
    const action = failure ? reviewFailureActions[failure.code] : undefined;

    return review.success && results.success ? (
        <ReviewOutcome review={review.data.review} initial={results.data} />
    ) : (
        <div className="mx-auto max-w-3xl space-y-8">
            <h1 className="text-4xl font-semibold tracking-tight text-balance">
                Results.
            </h1>
            {failure && (
                <ErrorAlert
                    title={reviewFailureTitle(failure.code)}
                    message={failure.message}
                    retryHref={action?.href ?? "/reviews"}
                    retryLabel={action?.label}
                />
            )}
        </div>
    );
};

export default ReviewResultsPage;

export { metadata };
