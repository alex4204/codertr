"use client";

import { cn } from "cn";
import * as React from "react";

const CommandEmpty = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="command-empty"
        className={cn("py-6 text-center text-sm", className)}
        {...props}
    />
);

export { CommandEmpty };
