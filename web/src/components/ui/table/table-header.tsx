"use client";
import { cn } from "cn";
import * as React from "react";
import {
    TableHeader as TableHeaderPrimitive,
    type TableHeaderProps,
} from "react-aria-components";
const TableHeader = <T,>({ className, ...props }: TableHeaderProps<T>) => (
    <TableHeaderPrimitive
        data-slot="table-header"
        className={cn("[&_tr]:border-b", className)}
        {...props}
    />
);
export { TableHeader };
