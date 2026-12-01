import { ReviewHeaderSkeleton } from "@/components/reviews/review-header-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded room: the review's header, then the call tiles and
// captions beside the code viewer.
const Loading = () => (
    <div role="status" aria-busy="true" className="space-y-8">
        <span className="sr-only">Loading the review…</span>
        <ReviewHeaderSkeleton />
        <Skeleton aria-hidden="true" className="h-[78dvh] min-h-112" />
    </div>
);

export default Loading;
