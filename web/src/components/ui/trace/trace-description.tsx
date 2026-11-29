"use client";

import { cn } from "cn";
import * as React from "react";

const TraceDescription = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="trace-description"
        className={cn(
            "shrink-0 text-muted-foreground/70 tabular-nums",
            className,
        )}
        {...props}
    />
);

export { TraceDescription };
