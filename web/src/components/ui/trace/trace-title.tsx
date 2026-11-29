"use client";

import { cn } from "cn";
import * as React from "react";

const TraceTitle = ({ className, ...props }: React.ComponentProps<"span">) => (
    <span
        data-slot="trace-title"
        className={cn("min-w-0 truncate motion-reduce:shimmer-none", className)}
        {...props}
    />
);

export { TraceTitle };
