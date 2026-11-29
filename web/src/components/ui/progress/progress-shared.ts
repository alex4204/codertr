"use client";

import * as React from "react";

type ProgressContextValue = {
    percentage?: number;
    isIndeterminate: boolean;
    valueText?: string;
};

const ProgressContext = React.createContext<ProgressContextValue | null>(null);

const useProgress = () => {
    const context = React.useContext(ProgressContext);
    if (!context) {
        throw new Error("useProgress must be used within a Progress.");
    }
    return context;
};

export { type ProgressContextValue, ProgressContext, useProgress };
