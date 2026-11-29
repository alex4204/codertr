import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded list: a few review rows.
const Loading = () => (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
        <span className="sr-only">Loading your reviews…</span>
        {Array.from({ length: 3 }, (_, index) => (
            <div
                key={index}
                aria-hidden="true"
                className="flex items-center gap-4 rounded-md border px-4 py-3.5"
            >
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-4 w-64" />
                </div>
                <Skeleton className="h-5 w-20 rounded-4xl" />
            </div>
        ))}
    </div>
);

export default Loading;
