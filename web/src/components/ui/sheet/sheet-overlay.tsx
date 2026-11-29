"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ModalOverlay as ModalOverlayPrimitive,
    type ModalOverlayProps as ModalOverlayPrimitiveProps,
} from "react-aria-components";

const SheetOverlay = ({
    className,
    children,
    ...props
}: Omit<ModalOverlayPrimitiveProps, "className" | "children"> & {
    className?: string;
    children: React.ReactNode;
}) => (
    <ModalOverlayPrimitive
        data-slot="sheet-overlay"
        isDismissable
        className={cn(
            "fixed inset-0 z-50 bg-black/10 transition-opacity duration-150 data-entering:opacity-0 data-exiting:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
            className,
        )}
        {...props}
    >
        {children}
    </ModalOverlayPrimitive>
);

export { SheetOverlay };
