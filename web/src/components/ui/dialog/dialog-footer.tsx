"use client";

import { cn } from "cn";
import * as React from "react";

import { DialogClose } from "@/components/ui/dialog/dialog-close";

const DialogFooter = ({
    className,
    showCloseButton = false,
    children,
    ...props
}: React.ComponentProps<"div"> & {
    showCloseButton?: boolean;
}) => (
    <div
        data-slot="dialog-footer"
        className={cn(
            "flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end",
            className,
        )}
        {...props}
    >
        {children}
        {showCloseButton && <DialogClose variant="outline">Close</DialogClose>}
    </div>
);

export { DialogFooter };
