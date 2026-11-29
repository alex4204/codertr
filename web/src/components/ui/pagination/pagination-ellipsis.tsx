import { EllipsisHorizontalIcon as MoreHorizontalIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

const PaginationEllipsis = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        aria-hidden
        data-slot="pagination-ellipsis"
        className={cn(
            "flex size-9 items-center justify-center [&_svg:not([class*='size-'])]:size-4",
            className,
        )}
        {...props}
    >
        <MoreHorizontalIcon />
        <span className="sr-only">More pages</span>
    </span>
);

export { PaginationEllipsis };
