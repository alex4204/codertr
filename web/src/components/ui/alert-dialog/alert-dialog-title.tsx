"use client";

import { cn } from "cn";
import * as React from "react";
import { Heading } from "react-aria-components";

const AlertDialogTitle = ({
    className,
    ...props
}: Omit<React.ComponentProps<typeof Heading>, "slot">) => (
    <Heading
        slot="title"
        data-slot="alert-dialog-title"
        className={cn(
            "font-heading text-lg font-medium sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
            className,
        )}
        {...props}
    />
);

export { AlertDialogTitle };
