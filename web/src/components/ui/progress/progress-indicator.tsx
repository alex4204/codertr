"use client";

import { cn } from "cn";
import * as React from "react";

import { useProgress } from "@/components/ui/progress/progress-shared";

const ProgressIndicator = ({
    className,
    style,
    ...props
}: React.ComponentProps<"span">) => {
    const { percentage, isIndeterminate } = useProgress();
    return (
        <span
            data-slot="progress-indicator"
            className={cn("h-full bg-primary transition-all", className)}
            style={{
                ...style,
                width: `${isIndeterminate ? 100 : (percentage ?? 0)}%`,
            }}
            {...props}
        />
    );
};

export { ProgressIndicator };
