"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ListBoxSection as ListBoxSectionPrimitive,
    type ListBoxSectionProps,
} from "react-aria-components";

const ComboboxGroup = <T extends object>({
    className,
    ...props
}: ListBoxSectionProps<T>) => (
    <ListBoxSectionPrimitive
        data-slot="combobox-group"
        className={cn(className)}
        {...props}
    />
);

export { ComboboxGroup };
