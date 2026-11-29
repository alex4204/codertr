"use client";

import { cn } from "cn";
import * as React from "react";

const PopoverDescription = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="popover-description"
        className={cn("text-muted-foreground", className)}
        {...props}
    />
);

export { PopoverDescription };
