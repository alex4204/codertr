"use client";

import { EllipsisHorizontalIcon as MoreHorizontalIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

const BreadcrumbEllipsis = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="breadcrumb-ellipsis"
        role="presentation"
        aria-hidden="true"
        className={cn(
            "flex size-5 items-center justify-center [&>svg]:size-4",
            className,
        )}
        {...props}
    >
        <MoreHorizontalIcon />
        <span className="sr-only">More</span>
    </span>
);

export { BreadcrumbEllipsis };
