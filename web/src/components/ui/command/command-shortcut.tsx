"use client";

import { cn } from "cn";
import * as React from "react";

const CommandShortcut = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="command-shortcut"
        className={cn(
            "ml-auto text-xs tracking-widest text-muted-foreground group-data-focused/command-item:text-foreground group-data-selected/command-item:text-foreground",
            className,
        )}
        {...props}
    />
);

export { CommandShortcut };
