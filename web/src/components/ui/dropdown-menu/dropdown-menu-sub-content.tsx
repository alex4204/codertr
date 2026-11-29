"use client";

import { cn } from "cn";
import * as React from "react";

import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";

const DropdownMenuSubContent = ({
    placement = "end top",
    crossOffset = -3,
    offset = 0,
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenu>) => (
    <DropdownMenu
        data-slot="dropdown-menu-sub-content"
        className={cn(
            "w-auto min-w-[96px] rounded-md bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 duration-100",
            className,
        )}
        placement={placement}
        crossOffset={crossOffset}
        offset={offset}
        {...props}
    />
);

export { DropdownMenuSubContent };
