"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Menu as MenuPrimitive,
    Popover as PopoverPrimitive,
} from "react-aria-components";

const DropdownMenu = ({
    "data-slot": dataSlot = "dropdown-menu-content",
    placement = "bottom start",
    offset = 4,
    crossOffset = 0,
    className,
    children,
    ...props
}: Omit<
    React.ComponentProps<typeof MenuPrimitive<object>>,
    "children" | "className"
> &
    Pick<
        React.ComponentProps<typeof PopoverPrimitive>,
        "placement" | "offset" | "crossOffset"
    > & {
        "data-slot"?: string;
        className?: string;
        children?: React.ReactNode;
    }) => (
    <PopoverPrimitive
        data-slot={dataSlot}
        placement={placement}
        offset={offset}
        crossOffset={crossOffset}
        className={cn(
            "z-50 w-(--trigger-width) min-w-32 origin-(--trigger-anchor-point) overflow-x-hidden overflow-y-auto rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:animate-out data-exiting:overflow-hidden data-exiting:fade-out-0 data-exiting:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2 **:data-[slot$=-item]:data-focused:bg-foreground/10",
            className,
        )}
    >
        <MenuPrimitive
            className="max-h-[inherit] overflow-x-hidden overflow-y-auto outline-hidden"
            {...props}
        >
            {children}
        </MenuPrimitive>
    </PopoverPrimitive>
);

export { DropdownMenu };
