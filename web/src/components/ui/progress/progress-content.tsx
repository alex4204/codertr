"use client";

import * as React from "react";

import { ProgressIndicator } from "@/components/ui/progress/progress-indicator";
import {
    type ProgressContextValue,
    ProgressContext,
} from "@/components/ui/progress/progress-shared";
import { ProgressTrack } from "@/components/ui/progress/progress-track";

const ProgressContent = ({
    children,
    percentage,
    isIndeterminate,
    valueText,
}: ProgressContextValue & {
    children?: React.ReactNode;
}) => {
    const context = React.useMemo(
        () => ({ percentage, isIndeterminate, valueText }),
        [percentage, isIndeterminate, valueText],
    );
    return (
        <ProgressContext value={context}>
            {children}
            <ProgressTrack>
                <ProgressIndicator />
            </ProgressTrack>
        </ProgressContext>
    );
};

export { ProgressContent };
