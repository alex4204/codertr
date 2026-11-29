"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Label as LabelPrimitive,
    type LabelProps,
} from "react-aria-components";

const ProgressLabel = ({ className, ...props }: LabelProps) => (
    <LabelPrimitive
        className={cn("text-sm font-medium", className)}
        data-slot="progress-label"
        {...props}
    />
);

export { ProgressLabel };
