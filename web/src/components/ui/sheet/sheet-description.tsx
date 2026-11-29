"use client";

import { cn } from "cn";
import * as React from "react";

const SheetDescription = ({
    className,
    ...props
}: Omit<React.ComponentProps<"div">, "slot">) => (
    <div
        data-slot="sheet-description"
        className={cn("text-sm text-muted-foreground", className)}
        {...props}
    />
);

export { SheetDescription };
