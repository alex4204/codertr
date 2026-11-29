"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Select as SelectPrimitive,
    type SelectProps,
} from "react-aria-components";

const Select = <T extends object, M extends "single" | "multiple" = "single">({
    className,
    ...props
}: SelectProps<T, M>) => (
    <SelectPrimitive
        data-slot="select"
        className={cn("w-fit", className)}
        {...props}
    />
);

export { Select };
