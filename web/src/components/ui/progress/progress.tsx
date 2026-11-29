"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ProgressBar as ProgressPrimitive,
    type ProgressBarProps as ProgressPrimitiveProps,
} from "react-aria-components";

import { ProgressContent } from "@/components/ui/progress/progress-content";

const Progress = ({
    className,
    children,
    ...props
}: Omit<ProgressPrimitiveProps, "children" | "className"> & {
    children?: React.ReactNode;
    className?: string;
}) => (
    <ProgressPrimitive
        data-slot="progress"
        className={cn("flex flex-wrap gap-3", className)}
        {...props}
    >
        {({ percentage, valueText, isIndeterminate }) => (
            <ProgressContent
                percentage={percentage}
                valueText={valueText}
                isIndeterminate={isIndeterminate}
            >
                {children}
            </ProgressContent>
        )}
    </ProgressPrimitive>
);

export { Progress };
