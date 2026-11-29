"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Table as TablePrimitive,
    type TableProps,
} from "react-aria-components";

const Table = ({ className, ...props }: TableProps) => (
    <div
        data-slot="table-container"
        className="relative w-full overflow-x-auto"
    >
        <TablePrimitive
            data-slot="table"
            className={cn("w-full caption-bottom text-sm", className)}
            {...props}
        />
    </div>
);

export { Table };
