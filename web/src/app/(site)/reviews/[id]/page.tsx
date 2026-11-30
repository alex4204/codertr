import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReviewOverview } from "@/components/reviews/review-overview";
import { ReviewRoom } from "@/components/reviews/room/review-room";
import { ErrorAlert } from "@/components/ui/error-alert";
import { reviewParamsSchema } from "@/lib/types/reviews";
import { verifySession } from "@/services/auth/session";
import { getReviewById } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "Review" };

// An id that can't be a review, or one that doesn't exist or is someone
// else's (`review_not_found`), is not found. An expired review offers a new
// one, GitHub access that needs renewing offers sign-in, and anything else
// (the API being down) is shown inline with a way back to the list.
const failureActions: Record<string, { href: string; label: string }> = {
    review_expired: { href: "/reviews/new", label: "Start a new review" },
    github_reauthorization_required: {
        href: "/login",
        label: "Sign in with GitHub again",
    },
};
const ReviewPage = async ({ params }: PageProps<"/reviews/[id]">) => {
    await verifySession();
    const parsed = reviewParamsSchema.safeParse(await params);
    if (!parsed.success) notFound();

    const result = await getReviewById(parsed.data.id);
    if (!result.success && result.error.code === "review_not_found") notFound();
    const action = result.success
        ? undefined
        : failureActions[result.error.code];

    return (
        <div className="space-y-8">
            <h1 className="text-4xl font-semibold tracking-tight text-balance">
                Review.
            </h1>
            {result.success ? (
                <>
                    <ReviewOverview review={result.data.review} />
                    <ReviewRoom review={result.data.review} />
                </>
            ) : (
                <ErrorAlert
                    title={
                        result.error.code === "review_expired"
                            ? "This review has expired"
                            : "This review couldn't be loaded"
                    }
                    message={result.error.message}
                    retryHref={action?.href ?? "/reviews"}
                    retryLabel={action?.label}
                />
            )}
        </div>
    );
};

export default ReviewPage;

export { metadata };
