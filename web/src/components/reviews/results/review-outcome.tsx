"use client";

import { FilesDiscussed } from "@/components/reviews/results/files-discussed";
import { ReviewSummary } from "@/components/reviews/results/review-summary";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Spinner } from "@/components/ui/spinner";
import { useReviewResults } from "@/hooks/use-review-results";
import type { ReviewResults } from "@/lib/types/reviews";

// What came out of the call: the summary (or why there isn't one), the code
// discussed and the transcript. Until the results are final they are checked
// again every few seconds, so a summary still being saved appears by itself.
const ReviewOutcome = ({ initial }: { initial: ReviewResults }) => {
    const results = useReviewResults(initial);

    return (
        <div className="space-y-6">
            {results.summary_status === "available" && results.summary ? (
                <ReviewSummary summary={results.summary} />
            ) : results.summary_status === "pending" ? (
                <p
                    role="status"
                    className="flex items-center gap-2 text-muted-foreground"
                >
                    <Spinner aria-hidden="true" />
                    {results.state === "ready"
                        ? "This review hasn't started yet."
                        : "Waiting for the call to finish and the summary to be saved…"}
                </p>
            ) : (
                <Alert>
                    <AlertDescription>
                        {results.state === "interrupted"
                            ? "The call ended before the reviewer could summarise it. The transcript and the code it showed are below."
                            : "There's no summary for this review. The transcript and the code it showed are below."}
                    </AlertDescription>
                </Alert>
            )}
            <FilesDiscussed files={results.files_discussed} />
            <ReviewTranscript
                turns={results.transcript}
                className="max-h-[32rem]"
            />
        </div>
    );
};

export { ReviewOutcome };
