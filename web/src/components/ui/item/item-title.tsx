"use client";

import { cn } from "cn";
import * as React from "react";

const ItemTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="item-title"
        className={cn(
            "line-clamp-1 flex w-fit items-center gap-2 text-sm leading-snug font-medium underline-offset-4",
            className,
        )}
        {...props}
    />
);

export { ItemTitle };
