"use client";

import { cn } from "cn";
import * as React from "react";
import {
    SelectValue as SelectValuePrimitive,
    type SelectValueProps,
} from "react-aria-components";

const SelectValue = <T extends object>({
    className,
    children,
    ...props
}: SelectValueProps<T>) => (
    <SelectValuePrimitive
        data-slot="select-value"
        className={cn(
            "flex flex-1 text-left data-placeholder:text-muted-foreground",
            className,
        )}
        {...props}
    >
        {typeof children === "function"
            ? children
            : ({ selectedItems, selectedText, defaultChildren }) =>
                  selectedItems.length > 1 ? selectedText : defaultChildren}
    </SelectValuePrimitive>
);

export { SelectValue };
