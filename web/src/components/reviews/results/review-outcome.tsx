"use client";

import { FilesDiscussed } from "@/components/reviews/results/files-discussed";
import { ReviewSummary } from "@/components/reviews/results/review-summary";
import { ReviewHeader } from "@/components/reviews/review-header";
import { ReviewMenu } from "@/components/reviews/review-menu";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { useReviewResults } from "@/hooks/use-review-results";
import type { Review, ReviewResults } from "@/lib/types/reviews";
import { reviewModes } from "@/lib/utils/reviews/review-modes";

// The results, laid out like a pull request page: the summary and the whole
// transcript in the main column, read by scrolling the page, and the code
// discussed in a slim sidebar that stays in view. On narrow screens it all
// stacks, with the code between the summary and the transcript.
// Until the results are final they are checked again every few seconds, so
// a summary still being saved appears by itself.
const ReviewOutcome = ({
    review,
    initial,
}: {
    review: Review;
    initial: ReviewResults;
}) => {
    const results = useReviewResults(initial);

    return (
        <div className="space-y-8">
            <ReviewHeader
                review={review}
                state={results.state}
                label={`${reviewModes[review.target.mode].label} results`}
                actions={<ReviewMenu reviewId={review.id} />}
            />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]">
                <ReviewSummary results={results} />
                <aside className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
                    <FilesDiscussed files={results.files_discussed} />
                </aside>
                <ReviewTranscript turns={results.transcript} />
            </div>
        </div>
    );
};

export { ReviewOutcome };
