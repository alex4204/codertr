"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Column as ColumnPrimitive,
    type ColumnProps,
} from "react-aria-components";

const TableHead = ({ className, ...props }: ColumnProps) => (
    <ColumnPrimitive
        data-slot="table-head"
        className={cn(
            "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([data-slot=checkbox])]:pr-0 [&:has([role=checkbox])]:pr-0",
            className,
        )}
        {...props}
    />
);

export { TableHead };
