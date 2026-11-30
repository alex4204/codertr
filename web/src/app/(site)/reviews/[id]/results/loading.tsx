import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded page: the header, the summary and the code discussed,
// and the transcript panel beside them (below on narrow screens), with both
// columns ending level.
const Loading = () => (
    <div role="status" aria-busy="true" className="mx-auto max-w-6xl space-y-8">
        <span className="sr-only">Loading the results…</span>
        <div aria-hidden="true" className="space-y-4 border-b pb-6">
            <Skeleton className="h-4 w-20" />
            <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-9 w-72" />
                <Skeleton className="h-5 w-96 max-w-full" />
            </div>
            <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-4xl" />
                <Skeleton className="h-4 w-56" />
            </div>
        </div>
        <div
            aria-hidden="true"
            className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]"
        >
            <div className="grid gap-6 lg:grid-rows-[auto_1fr]">
                <Card>
                    <CardHeader>
                        <Skeleton className="h-5 w-24" />
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="space-y-2">
                            <Skeleton className="h-5 w-full" />
                            <Skeleton className="h-5 w-full" />
                            <Skeleton className="h-5 w-2/3" />
                        </div>
                        {[0, 1, 2].map((section) => (
                            <div key={section} className="space-y-2">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="ms-5 h-4 w-5/6" />
                                <Skeleton className="ms-5 h-4 w-3/4" />
                            </div>
                        ))}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <Skeleton className="h-5 w-36" />
                        <Skeleton className="mt-1 h-4 w-72 max-w-full" />
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-28 w-full rounded-lg" />
                    </CardContent>
                </Card>
            </div>
            <Card className="h-[32rem] overflow-hidden lg:h-auto lg:min-h-[min(40rem,calc(100dvh-3rem))]">
                <CardHeader>
                    <Skeleton className="h-5 w-28" />
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                    <Skeleton className="h-14 w-4/5 rounded-2xl" />
                    <Skeleton className="h-9 w-3/5 self-end rounded-2xl" />
                    <Skeleton className="h-14 w-4/5 rounded-2xl" />
                    <Skeleton className="h-9 w-1/2 self-end rounded-2xl" />
                    <Skeleton className="h-14 w-3/4 rounded-2xl" />
                </CardContent>
            </Card>
        </div>
    </div>
);

export default Loading;
