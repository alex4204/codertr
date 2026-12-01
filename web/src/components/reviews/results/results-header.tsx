import {
    ArrowLeftIcon,
    ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";

import { DeleteReviewButton } from "@/components/reviews/delete-review-button";
import { Badge } from "@/components/ui/badge/badge";
import type { Review, ReviewState } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";
import { reviewModes } from "@/lib/utils/reviews/review-modes";

// The results page's heading: back to the list and a delete action, what was
// reviewed (linking to GitHub), and the review's state, target and date. `state` is passed
// separately because the results keep refreshing it.
const ResultsHeader = ({
    review,
    state,
}: {
    review: Review;
    state: ReviewState;
}) => (
    <header className="space-y-4 border-b pb-6">
        <div className="flex items-center justify-between gap-4">
            <Link
                href="/reviews"
                className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
                <ArrowLeftIcon aria-hidden="true" className="size-4" />
                Reviews
            </Link>
            <DeleteReviewButton reviewId={review.id} />
        </div>
        <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
                {reviewModes[review.target.mode].label} results
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-balance">
                <a
                    href={review.repo.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                    {review.repo.full_name}
                    <ArrowTopRightOnSquareIcon
                        aria-hidden="true"
                        className="size-5 text-muted-foreground"
                    />
                    <span className="sr-only">(opens GitHub)</span>
                </a>
            </h1>
            {review.repo.description && (
                <p className="text-muted-foreground">
                    {review.repo.description}
                </p>
            )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{reviewStateLabels[state]}</Badge>
            <span>{describeTarget(review)}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={review.created_at}>
                {formatReviewDate(review.created_at)}
            </time>
        </div>
    </header>
);

export { ResultsHeader };
