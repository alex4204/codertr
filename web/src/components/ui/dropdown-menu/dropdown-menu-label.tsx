"use client";

import { cn } from "cn";
import * as React from "react";
import { Header as HeaderPrimitive } from "react-aria-components";

const DropdownMenuLabel = ({
    className,
    inset,
    ...props
}: React.ComponentProps<typeof HeaderPrimitive> & {
    inset?: boolean;
}) => (
    <HeaderPrimitive
        data-slot="dropdown-menu-label"
        data-inset={inset}
        className={cn(
            "px-2 py-1.5 text-xs font-medium text-muted-foreground data-inset:pl-8",
            className,
        )}
        {...props}
    />
);

export { DropdownMenuLabel };
