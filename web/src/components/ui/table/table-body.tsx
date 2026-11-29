"use client";
import { cn } from "cn";
import * as React from "react";
import {
    TableBody as TableBodyPrimitive,
    type TableBodyProps,
} from "react-aria-components";
const TableBody = <T,>({ className, ...props }: TableBodyProps<T>) => (
    <TableBodyPrimitive
        data-slot="table-body"
        className={cn(
            "data-empty:h-24 data-empty:text-center [&_tr:last-child]:border-0",
            className,
        )}
        {...props}
    />
);
export { TableBody };
