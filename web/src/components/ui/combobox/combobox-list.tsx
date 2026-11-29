"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ListBox as ListBoxPrimitive,
    type ListBoxProps,
} from "react-aria-components";

const ComboboxList = <T extends object>({
    className,
    ...props
}: ListBoxProps<T>) => (
    <ListBoxPrimitive
        data-slot="combobox-list"
        className={cn(
            "group/combobox-content no-scrollbar max-h-[inherit] scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0",
            className,
        )}
        {...props}
    />
);

export { ComboboxList };
