import { Item } from "@/components/ui/item/item";
import { ItemContent } from "@/components/ui/item/item-content";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the loaded list: as many review rows as fit above the footer
// without making the page scroll. Extra rows are clipped. 24.5rem is
// everything else on the page: the navigation bar (5rem), the main padding
// (up to 8rem), the heading and its gap (about 7rem) and the footer (about
// 4.5rem). Short screens still get two rows.
const Loading = () => (
    <div
        role="status"
        aria-busy="true"
        className="flex max-h-[max(9rem,calc(100dvh-24.5rem))] flex-col gap-4 overflow-hidden"
    >
        <span className="sr-only">Loading your reviews…</span>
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
);

export default Loading;
