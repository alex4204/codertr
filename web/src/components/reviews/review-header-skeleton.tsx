import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

// ReviewHeader's shape while a review page loads.
const ReviewHeaderSkeleton = () => (
    <div aria-hidden="true" className="space-y-4">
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
        <Separator className="mt-6" />
    </div>
);

export { ReviewHeaderSkeleton };
