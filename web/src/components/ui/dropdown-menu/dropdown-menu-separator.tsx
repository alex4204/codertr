"use client";

import { cn } from "cn";
import * as React from "react";
import { Separator as SeparatorPrimitive } from "react-aria-components";

const DropdownMenuSeparator = ({
    className,
    ...props
}: React.ComponentProps<typeof SeparatorPrimitive>) => (
    <SeparatorPrimitive
        data-slot="dropdown-menu-separator"
        className={cn("-mx-1 my-1 h-px bg-border", className)}
        {...props}
    />
);

export { DropdownMenuSeparator };
