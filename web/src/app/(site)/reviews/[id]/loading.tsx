import { Card } from "@/components/ui/card/card";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded page: the heading and the review's overview card.
const Loading = () => (
    <div role="status" aria-busy="true" className="mx-auto max-w-3xl space-y-8">
        <span className="sr-only">Loading the review…</span>
        <Skeleton aria-hidden="true" className="h-10 w-40" />
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-1 h-6 w-64" />
                <Skeleton className="mt-1 h-4 w-3/4" />
                <Skeleton className="mt-3 h-5 w-72" />
            </CardHeader>
        </Card>
    </div>
);

export default Loading;
