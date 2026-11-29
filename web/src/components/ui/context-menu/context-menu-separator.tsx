"use client";

import { cn } from "cn";
import * as React from "react";
import { Separator as SeparatorPrimitive } from "react-aria-components";

const ContextMenuSeparator = ({
    className,
    ...props
}: React.ComponentProps<typeof SeparatorPrimitive>) => (
    <SeparatorPrimitive
        data-slot="context-menu-separator"
        className={cn("-mx-1 my-1 h-px bg-border", className)}
        {...props}
    />
);

export { ContextMenuSeparator };
