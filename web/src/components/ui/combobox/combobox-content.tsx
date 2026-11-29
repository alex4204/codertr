"use client";

import { cn } from "cn";
import * as React from "react";
import { Popover as PopoverPrimitive } from "react-aria-components";

const ComboboxContent = ({
    className,
    placement = "bottom",
    offset = 6,
    crossOffset = 0,
    anchor,
    ...props
}: Omit<
    React.ComponentProps<typeof PopoverPrimitive>,
    "className" | "children"
> & {
    className?: string;
    children?: React.ReactNode;
    anchor?: React.RefObject<HTMLDivElement | null>;
}) => (
    <PopoverPrimitive
        data-slot="combobox-content"
        placement={placement}
        offset={offset}
        crossOffset={crossOffset}
        triggerRef={anchor}
        className={cn(
            "relative isolate z-50 max-h-72 w-(--trigger-width) min-w-36 origin-(--trigger-anchor-point) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:animate-out data-exiting:fade-out-0 data-exiting:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2 **:data-[slot$=-item]:data-focused:bg-foreground/10 *:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-8 *:data-[slot=input-group]:border-input/30 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:shadow-none",
            className,
        )}
        {...props}
    />
);

export { ComboboxContent };
