"use client";

import { cn } from "cn";
import * as React from "react";

const ItemDescription = ({
    className,
    ...props
}: React.ComponentProps<"p">) => (
    <p
        data-slot="item-description"
        className={cn(
            "line-clamp-2 text-left text-sm leading-normal font-normal text-muted-foreground group-data-[size=xs]/item:text-xs [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
            className,
        )}
        {...props}
    />
);

export { ItemDescription };
