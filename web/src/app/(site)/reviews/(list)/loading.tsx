import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded list: review rows down to the bottom of the screen.
// More rows than fit are drawn and the rest clipped, so any screen height
// is filled without pushing the footer down.
const Loading = () => (
    <div
        role="status"
        aria-busy="true"
        className="flex max-h-[calc(100dvh-16rem)] flex-col gap-4 overflow-hidden"
    >
        <span className="sr-only">Loading your reviews…</span>
        {Array.from({ length: 12 }, (_, index) => (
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
