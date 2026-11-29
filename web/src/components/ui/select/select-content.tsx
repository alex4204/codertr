"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "react-aria-components";

import { SelectList } from "@/components/ui/select/select-list";
import { SelectPopover } from "@/components/ui/select/select-popover";

const SelectContent = ({
    className,
    children,
    placement = "bottom",
    offset = 4,
    crossOffset = 0,
    ...props
}: Omit<
    React.ComponentProps<typeof PopoverPrimitive>,
    "className" | "children"
> & {
    className?: string;
    children?: React.ReactNode;
}) => (
    <SelectPopover
        className={className}
        placement={placement}
        offset={offset}
        crossOffset={crossOffset}
        {...props}
    >
        <SelectList>{children}</SelectList>
    </SelectPopover>
);

export { SelectContent };
