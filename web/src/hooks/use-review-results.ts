import { useEffect, useState } from "react";

import type { ReviewResults } from "@/lib/types/reviews";
import { reviewClient } from "@/lib/utils/reviews/review-client";
import { resultsPollMs } from "@/lib/utils/reviews/review-results";

// A review's results, starting from the server's and checked again every few
// seconds until they are final. A failed check keeps what is shown and tries
// again on the next tick.
const useReviewResults = (initial: ReviewResults) => {
    const [results, setResults] = useState(initial);

    useEffect(() => {
        if (results.final) return;
        const client = reviewClient(results.review_id);
        const timer = setInterval(async () => {
            const next = await client.results();
            if (next.success) setResults(next.data);
        }, resultsPollMs);
        return () => clearInterval(timer);
    }, [results.final, results.review_id]);

    return results;
};

export { useReviewResults };
