"use client";

import { cn } from "cn";
import * as React from "react";
import { Heading } from "react-aria-components";

const DialogTitle = ({
    className,
    ...props
}: Omit<React.ComponentProps<typeof Heading>, "slot">) => (
    <Heading
        slot="title"
        data-slot="dialog-title"
        className={cn("font-heading leading-none font-medium", className)}
        {...props}
    />
);

export { DialogTitle };
