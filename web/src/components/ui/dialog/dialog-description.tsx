"use client";

import { cn } from "cn";
import * as React from "react";

const DialogDescription = ({
    className,
    ...props
}: Omit<React.ComponentProps<"div">, "slot">) => (
    <div
        data-slot="dialog-description"
        className={cn(
            "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
            className,
        )}
        {...props}
    />
);

export { DialogDescription };
