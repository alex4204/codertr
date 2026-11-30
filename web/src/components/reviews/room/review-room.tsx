"use client";

import { useMemo } from "react";

import { ReviewViewer } from "@/components/viewer/review-viewer";
import { useViewer } from "@/hooks/use-viewer";
import type { Review } from "@/lib/types/reviews";
import { reviewClient } from "@/lib/utils/reviews/review-client";
import { reviewReads } from "@/lib/utils/reviews/review-reads";

// The review room. It owns the viewer state and the review's reads, so the
// viewer and (once the call is connected) the reviewer's tools share them.
const ReviewRoom = ({ review }: { review: Review }) => {
    const reads = useMemo(
        () => reviewReads(reviewClient(review.id)),
        [review.id],
    );
    const viewer = useViewer();

    return (
        <div className="h-[70dvh] min-h-96">
            <ReviewViewer
                mode={review.target.mode}
                viewer={viewer}
                reads={reads}
            />
        </div>
    );
};

export { ReviewRoom };
