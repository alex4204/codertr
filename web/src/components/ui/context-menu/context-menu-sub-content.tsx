"use client";

import { cn } from "cn";
import * as React from "react";

import { ContextMenu } from "@/components/ui/context-menu/context-menu";

const ContextMenuSubContent = ({
    placement = "end top",
    crossOffset = -3,
    offset = 0,
    className,
    ...props
}: React.ComponentProps<typeof ContextMenu>) => (
    <ContextMenu
        data-slot="context-menu-sub-content"
        className={cn(
            "w-auto min-w-32 rounded-md border bg-popover p-1 text-popover-foreground shadow-lg duration-100",
            className,
        )}
        placement={placement}
        crossOffset={crossOffset}
        offset={offset}
        {...props}
    />
);

export { ContextMenuSubContent };
