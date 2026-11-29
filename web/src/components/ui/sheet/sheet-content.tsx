"use client";

import * as React from "react";

import { Sheet } from "@/components/ui/sheet/sheet";

const SheetContent = ({
    className,
    children,
    side = "right",
    showCloseButton = true,
    ...props
}: React.ComponentProps<typeof Sheet> & {
    side?: "top" | "right" | "bottom" | "left";
    showCloseButton?: boolean;
}) => (
    <Sheet
        className={className}
        side={side}
        showCloseButton={showCloseButton}
        {...props}
    >
        {children}
    </Sheet>
);

export { SheetContent };
