"use client";

import { cn } from "cn";
import * as React from "react";
import { Cell as CellPrimitive, type CellProps } from "react-aria-components";

const TableCell = ({ className, ...props }: CellProps) => (
    <CellPrimitive
        data-slot="table-cell"
        className={cn(
            "p-2 align-middle whitespace-nowrap [&:has([data-slot=checkbox])]:pr-0 [&:has([role=checkbox])]:pr-0",
            className,
        )}
        {...props}
    />
);

export { TableCell };
