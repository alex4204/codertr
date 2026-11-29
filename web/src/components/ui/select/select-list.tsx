"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ListBox as ListBoxPrimitive,
    type ListBoxProps,
} from "react-aria-components";

const SelectList = <T extends object>({
    className,
    ...props
}: ListBoxProps<T>) => (
    <ListBoxPrimitive
        data-slot="select-list"
        className={cn(
            "group/select-list max-h-[inherit] overflow-x-hidden overflow-y-auto p-0 outline-hidden",
            className,
        )}
        {...props}
    />
);

export { SelectList };
