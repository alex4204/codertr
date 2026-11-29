"use client";

import { type VariantProps } from "class-variance-authority";
import * as React from "react";

import { toggleVariants } from "@/components/ui/toggle/toggle-variants";

const ToggleGroupContext = React.createContext<
    VariantProps<typeof toggleVariants> & {
        spacing?: number;
        orientation?: "horizontal" | "vertical";
    }
>({
    size: "default",
    variant: "default",
    spacing: 2,
    orientation: "horizontal",
});

export { ToggleGroupContext };
