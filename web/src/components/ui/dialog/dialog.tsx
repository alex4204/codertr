"use client";

import { XMarkIcon as XIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    Dialog as DialogPrimitive,
    Modal as ModalPrimitive,
    type ModalOverlayProps as ModalOverlayPrimitiveProps,
} from "react-aria-components";

import { DialogClose } from "@/components/ui/dialog/dialog-close";
import { DialogOverlay } from "@/components/ui/dialog/dialog-overlay";

const Dialog = ({
    className,
    children,
    showCloseButton = true,
    isDismissable = true,
    ...props
}: Omit<ModalOverlayPrimitiveProps, "className" | "children"> &
    Pick<React.ComponentProps<typeof ModalPrimitive>, "isDismissable"> & {
        className?: string;
        children: React.ReactNode;
        showCloseButton?: boolean;
    }) => (
    <DialogOverlay isDismissable={isDismissable} {...props}>
        <ModalPrimitive
            data-slot="dialog-content"
            className={cn(
                "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-6 overflow-hidden rounded-xl bg-popover p-6 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:animate-out data-exiting:fade-out-0 data-exiting:zoom-out-95 sm:max-w-md",
                className,
            )}
        >
            <DialogPrimitive
                data-slot="dialog"
                className="flex min-h-0 flex-1 flex-col [gap:inherit] outline-none"
            >
                {children}
                {showCloseButton && (
                    <DialogClose
                        variant="ghost"
                        className="absolute top-4 right-4 z-10"
                        size="icon-sm"
                    >
                        <XIcon />
                        <span className="sr-only">Close</span>
                    </DialogClose>
                )}
            </DialogPrimitive>
        </ModalPrimitive>
    </DialogOverlay>
);

export { Dialog };
