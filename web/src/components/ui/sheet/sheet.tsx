"use client";

import { XMarkIcon as XIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    Modal as ModalPrimitive,
    Dialog as SheetPrimitive,
    type ModalOverlayProps as ModalOverlayPrimitiveProps,
} from "react-aria-components";

import { SheetClose } from "@/components/ui/sheet/sheet-close";
import { SheetOverlay } from "@/components/ui/sheet/sheet-overlay";

const Sheet = ({
    className,
    children,
    side = "right",
    showCloseButton = true,
    ...props
}: Omit<ModalOverlayPrimitiveProps, "className" | "children"> &
    Pick<React.ComponentProps<typeof ModalPrimitive>, "isDismissable"> & {
        className?: string;
        children: React.ReactNode;
        side?: "top" | "right" | "bottom" | "left";
        showCloseButton?: boolean;
    }) => (
    <SheetOverlay {...props}>
        <ModalPrimitive
            data-slot="sheet-content"
            data-side={side}
            className={cn(
                "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition duration-200 ease-in-out data-entering:opacity-0 data-exiting:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=bottom]:data-entering:translate-y-[2.5rem] data-[side=bottom]:data-exiting:translate-y-[2.5rem] data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-entering:translate-x-[-2.5rem] data-[side=left]:data-exiting:translate-x-[-2.5rem] data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-entering:translate-x-[2.5rem] data-[side=right]:data-exiting:translate-x-[2.5rem] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-entering:translate-y-[-2.5rem] data-[side=top]:data-exiting:translate-y-[-2.5rem] data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
                className,
            )}
        >
            <SheetPrimitive
                data-slot="sheet"
                className="[display:inherit] h-full max-h-[inherit] [flex-direction:inherit] [gap:inherit] outline-none"
            >
                {children}
                {showCloseButton && (
                    <SheetClose
                        variant="ghost"
                        className="absolute top-4 right-4"
                        size="icon-sm"
                    >
                        <XIcon />
                        <span className="sr-only">Close</span>
                    </SheetClose>
                )}
            </SheetPrimitive>
        </ModalPrimitive>
    </SheetOverlay>
);

export { Sheet };
