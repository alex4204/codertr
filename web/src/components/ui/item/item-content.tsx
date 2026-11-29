"use client";

import { cn } from "cn";
import * as React from "react";

const ItemContent = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="item-content"
        className={cn(
            "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 [&+[data-slot=item-content]]:flex-none",
            className,
        )}
        {...props}
    />
);

export { ItemContent };
