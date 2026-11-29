"use client";

import { cn } from "cn";
import * as React from "react";
import { Separator as SeparatorPrimitive } from "react-aria-components";

const SelectSeparator = ({
    className,
    ...props
}: React.ComponentProps<typeof SeparatorPrimitive>) => (
    <SeparatorPrimitive
        data-slot="select-separator"
        className={cn(
            "pointer-events-none -mx-1 my-1 h-px bg-border",
            className,
        )}
        {...props}
    />
);

export { SelectSeparator };
