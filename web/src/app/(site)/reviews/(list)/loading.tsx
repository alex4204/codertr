import { Item } from "@/components/ui/item/item";
import { ItemContent } from "@/components/ui/item/item-content";
import { Skeleton } from "@/components/ui/skeleton";
import { reviewListView } from "@/lib/utils/reviews/review-list-view";

// Mirrors the loaded list: the usage line and its buttons, then as many
// review rows (table rows, or cards in the legacy view) as fit above the
// footer without making the page scroll. Extra rows are clipped. 27.75rem is
// everything else on the page: the navigation bar (5rem), the main padding
// (up to 8rem), the heading and its gap (about 7rem), the usage line and its
// gap (3.25rem) and the footer (about 4.5rem). Short screens still get two
// rows.
const Loading = () => (
    <div role="status" aria-busy="true" className="space-y-4">
        <span className="sr-only">Loading your reviews…</span>
        <div
            aria-hidden="true"
            className="flex flex-wrap items-center justify-between gap-4"
        >
            <Skeleton className="h-5 w-48" />
            <div className="flex items-center gap-2">
                {reviewListView === "table" && (
                    <Skeleton className="h-9 w-24" />
                )}
                <Skeleton className="h-9 w-32" />
            </div>
        </div>
        {reviewListView === "table" ? (
            <div
                aria-hidden="true"
                className="max-h-[max(9rem,calc(100dvh-27.75rem))] overflow-hidden rounded-xl border"
            >
                <div className="h-10 border-b bg-muted/50" />
                {Array.from({ length: 12 }, (_, index) => (
                    <div
                        key={index}
                        className="flex h-11 items-center gap-6 border-b ps-4 pe-4"
                    >
                        <Skeleton className="size-4" />
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-4 w-40 max-sm:hidden" />
                        <Skeleton className="h-4 w-28 max-md:hidden" />
                        <Skeleton className="ms-auto h-5 w-20 rounded-4xl" />
                    </div>
                ))}
            </div>
        ) : (
            <div className="flex max-h-[max(9rem,calc(100dvh-27.75rem))] flex-col gap-4 overflow-hidden">
                {Array.from({ length: 12 }, (_, index) => (
                    <Item key={index} variant="outline" aria-hidden="true">
                        <ItemContent className="gap-2">
                            <Skeleton className="h-4 w-48" />
                            <Skeleton className="h-4 w-64" />
                        </ItemContent>
                        <Skeleton className="h-5 w-20 rounded-4xl" />
                    </Item>
                ))}
            </div>
        )}
    </div>
);

export default Loading;
