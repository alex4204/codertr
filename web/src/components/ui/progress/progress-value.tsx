"use client";

import { cn } from "cn";
import * as React from "react";

import { useProgress } from "@/components/ui/progress/progress-shared";

const ProgressValue = ({
    className,
    children,
    ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
    children?: (value: string) => React.ReactNode;
}) => {
    const { valueText } = useProgress();
    return (
        <span
            className={cn(
                "ml-auto text-sm text-muted-foreground tabular-nums",
                className,
            )}
            data-slot="progress-value"
            {...props}
        >
            {children && valueText != null ? children(valueText) : valueText}
        </span>
    );
};

export { ProgressValue };
