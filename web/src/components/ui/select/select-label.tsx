"use client";

import { cn } from "cn";
import * as React from "react";
import { Header as HeaderPrimitive } from "react-aria-components";

const SelectLabel = ({
    className,
    ...props
}: React.ComponentProps<typeof HeaderPrimitive>) => (
    <HeaderPrimitive
        data-slot="select-label"
        className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
        {...props}
    />
);

export { SelectLabel };
