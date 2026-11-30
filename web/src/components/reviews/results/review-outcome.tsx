"use client";

import { FilesDiscussed } from "@/components/reviews/results/files-discussed";
import { ResultsHeader } from "@/components/reviews/results/results-header";
import { ReviewSummary } from "@/components/reviews/results/review-summary";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { useReviewResults } from "@/hooks/use-review-results";
import type { Review, ReviewResults } from "@/lib/types/reviews";

// The results as a report: the header, then the summary and the code
// discussed, with the transcript beside them, exactly as tall as they are
// and scrolling inside (stacked below on narrow screens). The transcript is
// positioned out of the flow so its length never stretches the row. Until the
// results are final they are checked again every few seconds, so a summary
// still being saved appears by itself.
const ReviewOutcome = ({
    review,
    initial,
}: {
    review: Review;
    initial: ReviewResults;
}) => {
    const results = useReviewResults(initial);

    return (
        <div className="mx-auto max-w-6xl space-y-8">
            <ResultsHeader review={review} state={results.state} />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
                <div className="space-y-6">
                    <ReviewSummary results={results} />
                    <FilesDiscussed files={results.files_discussed} />
                </div>
                <div className="lg:relative lg:min-h-96">
                    <ReviewTranscript
                        turns={results.transcript}
                        className="max-h-[32rem] lg:absolute lg:inset-0 lg:max-h-none"
                    />
                </div>
            </div>
        </div>
    );
};

export { ReviewOutcome };
