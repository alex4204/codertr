"use client";

import { cn } from "cn";
import * as React from "react";
import { Separator, type SeparatorProps } from "react-aria-components";

const CommandSeparator = ({ className, ...props }: SeparatorProps) => (
    <Separator
        data-slot="command-separator"
        className={cn("-mx-1 h-px w-auto bg-border", className)}
        {...props}
    />
);

export { CommandSeparator };
