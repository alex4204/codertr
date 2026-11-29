"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Header as HeaderPrimitive,
    type HeaderProps,
} from "react-aria-components";

const ComboboxLabel = ({ className, ...props }: HeaderProps) => (
    <HeaderPrimitive
        data-slot="combobox-label"
        className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
        {...props}
    />
);

export { ComboboxLabel };
