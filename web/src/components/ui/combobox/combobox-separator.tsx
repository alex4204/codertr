"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Separator as SeparatorPrimitive,
    type SeparatorProps,
} from "react-aria-components";

const ComboboxSeparator = ({ className, ...props }: SeparatorProps) => (
    <SeparatorPrimitive
        data-slot="combobox-separator"
        className={cn("-mx-1 my-1 h-px bg-border", className)}
        {...props}
    />
);

export { ComboboxSeparator };
