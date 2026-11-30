import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded page: the header, then the summary and the transcript
// in the main column, with the code discussed in the sidebar (between them
// on narrow screens).
const Loading = () => (
    <div role="status" aria-busy="true" className="space-y-8">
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
            className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]"
        >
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
            <Card
                size="sm"
                className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
            >
                <CardHeader>
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="mt-1 h-4 w-52" />
                </CardHeader>
                <CardContent className="space-y-3">
                    {[0, 1, 2].map((file) => (
                        <div key={file} className="space-y-1.5">
                            <Skeleton className="h-4 w-40" />
                            <Skeleton className="h-3 w-56" />
                        </div>
                    ))}
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <Skeleton className="h-5 w-28" />
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                    <Skeleton className="h-14 w-3/5 rounded-2xl" />
                    <Skeleton className="h-9 w-2/5 self-end rounded-2xl" />
                    <Skeleton className="h-14 w-3/5 rounded-2xl" />
                    <Skeleton className="h-9 w-1/3 self-end rounded-2xl" />
                    <Skeleton className="h-14 w-1/2 rounded-2xl" />
                </CardContent>
            </Card>
        </div>
    </div>
);

export default Loading;
