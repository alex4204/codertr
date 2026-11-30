import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded page: the heading, the review's overview card, the
// summary and the code discussed.
const Loading = () => (
    <div role="status" aria-busy="true" className="mx-auto max-w-3xl space-y-8">
        <span className="sr-only">Loading the results…</span>
        <Skeleton aria-hidden="true" className="h-10 w-40" />
        {[0, 1, 2].map((card) => (
            <Card key={card} aria-hidden="true">
                <CardHeader>
                    <Skeleton className="h-6 w-48" />
                </CardHeader>
                <CardContent className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-2/3" />
                </CardContent>
            </Card>
        ))}
    </div>
);

export default Loading;
