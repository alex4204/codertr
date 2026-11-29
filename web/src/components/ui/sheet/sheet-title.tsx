"use client";

import { cn } from "cn";
import * as React from "react";
import { Heading } from "react-aria-components";

const SheetTitle = ({
    className,
    ...props
}: Omit<React.ComponentProps<typeof Heading>, "slot">) => (
    <Heading
        slot="title"
        data-slot="sheet-title"
        className={cn("font-heading font-medium text-foreground", className)}
        {...props}
    />
);

export { SheetTitle };
