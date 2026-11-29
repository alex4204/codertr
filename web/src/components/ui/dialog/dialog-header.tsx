"use client";

import { cn } from "cn";
import * as React from "react";

const DialogHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="dialog-header"
        className={cn("flex shrink-0 flex-col gap-2", className)}
        {...props}
    />
);

export { DialogHeader };
