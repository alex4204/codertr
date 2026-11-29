"use client";

import { cn } from "cn";
import * as React from "react";

const AlertDialogDescription = ({
    className,
    ...props
}: Omit<React.ComponentProps<"div">, "slot">) => (
    <div
        data-slot="alert-dialog-description"
        className={cn(
            "text-sm text-balance text-muted-foreground md:text-pretty *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
            className,
        )}
        {...props}
    />
);

export { AlertDialogDescription };
