"use client";

import { FilesDiscussed } from "@/components/reviews/results/files-discussed";
import { ReviewSummary } from "@/components/reviews/results/review-summary";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { useReviewResults } from "@/hooks/use-review-results";
import type { ReviewResults } from "@/lib/types/reviews";

// What came out of the call, one card each: the summary (or why there isn't
// one), the code discussed and the transcript. Until the results are final
// they are checked again every few seconds, so a summary still being saved
// appears by itself.
const ReviewOutcome = ({ initial }: { initial: ReviewResults }) => {
    const results = useReviewResults(initial);

    return (
        <>
            <ReviewSummary results={results} />
            <FilesDiscussed files={results.files_discussed} />
            <ReviewTranscript
                turns={results.transcript}
                className="max-h-[32rem]"
            />
        </>
    );
};

export { ReviewOutcome };
