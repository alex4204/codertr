"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Dialog as AlertDialogPrimitive,
    Modal as ModalPrimitive,
    type ModalOverlayProps as ModalOverlayPrimitiveProps,
} from "react-aria-components";

import { AlertDialogOverlay } from "@/components/ui/alert-dialog/alert-dialog-overlay";

const AlertDialog = ({
    className,
    size = "default",
    children,
    ...props
}: Omit<ModalOverlayPrimitiveProps, "className" | "children"> &
    Pick<React.ComponentProps<typeof ModalPrimitive>, "isDismissable"> & {
        className?: string;
        size?: "default" | "sm";
        children: React.ReactNode;
    }) => (
    <AlertDialogOverlay {...props}>
        <ModalPrimitive
            data-slot="alert-dialog-content"
            data-size={size}
            className={cn(
                "group/alert-dialog-content fixed top-1/2 left-1/2 z-50 grid w-full -translate-x-1/2 -translate-y-1/2 gap-6 rounded-xl bg-popover p-6 text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:animate-out data-exiting:fade-out-0 data-exiting:zoom-out-95 data-[size=default]:max-w-xs data-[size=sm]:max-w-xs data-[size=default]:sm:max-w-lg",
                className,
            )}
        >
            <AlertDialogPrimitive
                data-slot="alert-dialog"
                role="alertdialog"
                className="[display:inherit] [gap:inherit] outline-none"
            >
                {children}
            </AlertDialogPrimitive>
        </ModalPrimitive>
    </AlertDialogOverlay>
);

export { AlertDialog };
