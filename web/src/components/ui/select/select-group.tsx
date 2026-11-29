"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ListBoxSection as ListBoxSectionPrimitive,
    type ListBoxSectionProps as SelectGroupProps,
} from "react-aria-components";

const SelectGroup = <T extends object>({
    className,
    ...props
}: SelectGroupProps<T>) => (
    <ListBoxSectionPrimitive
        data-slot="select-group"
        className={cn("scroll-my-1 p-1", className)}
        {...props}
    />
);

export { SelectGroup };
