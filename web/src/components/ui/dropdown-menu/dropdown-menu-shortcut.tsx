"use client";

import { cn } from "cn";
import * as React from "react";

const DropdownMenuShortcut = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="dropdown-menu-shortcut"
        className={cn(
            "ml-auto text-xs tracking-widest text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground",
            className,
        )}
        {...props}
    />
);

export { DropdownMenuShortcut };
