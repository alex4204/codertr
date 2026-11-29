"use client";

import { cn } from "cn";
import * as React from "react";

const AlertDialogFooter = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="alert-dialog-footer"
        className={cn(
            "flex flex-col-reverse gap-2 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end",
            className,
        )}
        {...props}
    />
);

export { AlertDialogFooter };
