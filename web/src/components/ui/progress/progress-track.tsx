"use client";

import { cn } from "cn";
import * as React from "react";

const ProgressTrack = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        className={cn(
            "relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full bg-muted",
            className,
        )}
        data-slot="progress-track"
        {...props}
    />
);

export { ProgressTrack };
