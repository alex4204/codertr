"use client";
import { cn } from "cn";
import * as React from "react";
import { Row as RowPrimitive, type RowProps } from "react-aria-components";
const TableRow = <T,>({ className, ...props }: RowProps<T>) => (
    <RowPrimitive
        data-slot="table-row"
        className={cn(
            "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted data-selected:bg-muted",
            className,
        )}
        {...props}
    />
);
export { TableRow };
