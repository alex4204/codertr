"use client";
import { cn } from "cn";
import * as React from "react";
import {
    TableFooter as TableFooterPrimitive,
    type TableFooterProps,
} from "react-aria-components";
const TableFooter = <T,>({ className, ...props }: TableFooterProps<T>) => (
    <TableFooterPrimitive
        data-slot="table-footer"
        className={cn(
            "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
            className,
        )}
        {...props}
    />
);
export { TableFooter };
