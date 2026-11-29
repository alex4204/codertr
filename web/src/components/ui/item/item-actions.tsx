"use client";

import { cn } from "cn";
import * as React from "react";

const ItemActions = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="item-actions"
        className={cn("flex items-center gap-2", className)}
        {...props}
    />
);

export { ItemActions };
