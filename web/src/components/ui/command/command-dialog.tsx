"use client";

import { cn } from "cn";
import * as React from "react";

import { Dialog } from "@/components/ui/dialog/dialog";
import { DialogDescription } from "@/components/ui/dialog/dialog-description";
import { DialogHeader } from "@/components/ui/dialog/dialog-header";
import { DialogTitle } from "@/components/ui/dialog/dialog-title";

const CommandDialog = ({
    title = "Command Palette",
    description = "Search for a command to run...",
    children,
    open,
    onOpenChange,
    className,
    showCloseButton = false,
    ...props
}: Omit<
    React.ComponentProps<typeof Dialog>,
    "children" | "className" | "isOpen" | "onOpenChange"
> & {
    title?: string;
    description?: string;
    open?: boolean;
    onOpenChange?: (isOpen: boolean) => void;
    className?: string;
    showCloseButton?: boolean;
    children: React.ReactNode;
}) => (
    <Dialog
        isOpen={open}
        onOpenChange={onOpenChange}
        className={cn(
            "top-1/3 translate-y-0 overflow-hidden rounded-xl! p-0",
            className,
        )}
        showCloseButton={showCloseButton}
        isDismissable
        {...props}
    >
        <DialogHeader className="sr-only">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
    </Dialog>
);

export { CommandDialog };
