"use client";

import { cn } from "cn";
import * as React from "react";

const SheetFooter = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="sheet-footer"
        className={cn("mt-auto flex flex-col gap-2 p-4", className)}
        {...props}
    />
);

export { SheetFooter };
