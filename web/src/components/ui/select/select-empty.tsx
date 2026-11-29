"use client";

import { cn } from "cn";
import * as React from "react";

const SelectEmpty = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="select-empty"
        className={cn(
            "hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/select-list:flex",
            className,
        )}
        {...props}
    />
);

export { SelectEmpty };
