"use client";

import { cn } from "cn";
import * as React from "react";

const TraceIcon = ({ className, ...props }: React.ComponentProps<"span">) => (
    <span
        data-slot="trace-icon"
        aria-hidden="true"
        className={cn(
            "flex size-4 shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [[data-slot=trace-title]~&]:-ml-1",
            className,
        )}
        {...props}
    />
);

export { TraceIcon };
