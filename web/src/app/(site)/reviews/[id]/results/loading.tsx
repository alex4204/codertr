import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded page card for card: the heading, what was reviewed, the
// summary, the code discussed and the transcript.
const Loading = () => (
    <div role="status" aria-busy="true" className="mx-auto max-w-3xl space-y-6">
        <span className="sr-only">Loading the results…</span>
        <Skeleton aria-hidden="true" className="h-10 w-40" />
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-1 h-5 w-64" />
                <Skeleton className="mt-1 h-4 w-3/4" />
                <div className="flex items-center gap-2 pt-2">
                    <Skeleton className="h-5 w-20 rounded-4xl" />
                    <Skeleton className="h-4 w-56" />
                </div>
            </CardHeader>
        </Card>
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-5 w-24" />
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                </div>
                {[0, 1].map((section) => (
                    <div key={section} className="space-y-2">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="ms-5 h-4 w-5/6" />
                        <Skeleton className="ms-5 h-4 w-3/4" />
                    </div>
                ))}
            </CardContent>
        </Card>
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-5 w-36" />
                <Skeleton className="mt-1 h-4 w-72" />
            </CardHeader>
            <CardContent className="space-y-2">
                <Skeleton className="h-4 w-80" />
                <Skeleton className="h-4 w-64" />
            </CardContent>
        </Card>
        <Card aria-hidden="true">
            <CardHeader>
                <Skeleton className="h-5 w-28" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
                <Skeleton className="h-12 w-3/4 rounded-2xl" />
                <Skeleton className="h-9 w-1/2 self-end rounded-2xl" />
                <Skeleton className="h-12 w-2/3 rounded-2xl" />
            </CardContent>
        </Card>
    </div>
);

export default Loading;
