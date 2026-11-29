"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Popover as PopoverPrimitive,
    type PopoverProps as PopoverPrimitiveProps,
} from "react-aria-components";

const Popover = ({
    className,
    placement = "bottom",
    offset = 4,
    crossOffset = 0,
    ...props
}: Omit<PopoverPrimitiveProps, "className"> & {
    className?: string;
}) => (
    <PopoverPrimitive
        data-slot="popover-content"
        placement={placement}
        offset={offset}
        crossOffset={crossOffset}
        className={cn(
            "z-50 flex w-72 origin-(--trigger-anchor-point) flex-col gap-4 rounded-md bg-popover p-4 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:animate-out data-exiting:fade-out-0 data-exiting:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2",
            className,
        )}
        {...props}
    />
);

export { Popover };
