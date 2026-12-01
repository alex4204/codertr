import { Card } from "@/components/ui/card/card";
import { CardFooter } from "@/components/ui/card/card-footer";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded room: the heading, the review's overview card with its
// call controls, and the code viewer.
const Loading = () => (
    <div role="status" aria-busy="true" className="space-y-8">
        <span className="sr-only">Loading the review…</span>
        <Skeleton aria-hidden="true" className="h-10 w-40" />
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-1 h-6 w-64" />
                <Skeleton className="mt-1 h-4 w-3/4" />
                <Skeleton className="mt-3 h-5 w-72" />
            </CardHeader>
            <CardFooter className="justify-end border-t">
                <Skeleton className="h-9 w-40" />
            </CardFooter>
        </Card>
        <Skeleton aria-hidden="true" className="h-[70dvh] min-h-96" />
    </div>
);

export default Loading;
