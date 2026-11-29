"use client";

import { cn } from "cn";
import * as React from "react";

const TableCaption = ({
    className,
    ...props
}: React.ComponentProps<"figcaption">) => (
    <figcaption
        data-slot="table-caption"
        className={cn(
            "mt-4 text-center text-sm text-muted-foreground",
            className,
        )}
        {...props}
    />
);

export { TableCaption };
