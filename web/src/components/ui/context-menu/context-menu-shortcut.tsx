"use client";

import { cn } from "cn";
import * as React from "react";

const ContextMenuShortcut = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="context-menu-shortcut"
        className={cn(
            "ml-auto text-xs tracking-widest text-muted-foreground group-focus/context-menu-item:text-accent-foreground",
            className,
        )}
        {...props}
    />
);

export { ContextMenuShortcut };
