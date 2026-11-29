import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded page: the review setup card.
const Loading = () => (
    <div role="status" aria-busy="true">
        <span className="sr-only">Loading review setup…</span>
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-5 w-56" />
                <Skeleton className="mt-1 h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-4">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-9 w-48" />
            </CardContent>
        </Card>
    </div>
);

export default Loading;
