"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ModalOverlay as ModalOverlayPrimitive,
    type ModalOverlayProps as ModalOverlayPrimitiveProps,
} from "react-aria-components";

const AlertDialogOverlay = ({
    className,
    children,
    ...props
}: Omit<ModalOverlayPrimitiveProps, "className" | "children"> & {
    className?: string;
    children: React.ReactNode;
}) => (
    <ModalOverlayPrimitive
        data-slot="alert-dialog-overlay"
        className={cn(
            "fixed inset-0 isolate z-50 bg-black/10 duration-100 data-entering:animate-in data-entering:fade-in-0 data-exiting:animate-out data-exiting:fade-out-0 supports-backdrop-filter:backdrop-blur-xs",
            className,
        )}
        {...props}
    >
        {children}
    </ModalOverlayPrimitive>
);

export { AlertDialogOverlay };
