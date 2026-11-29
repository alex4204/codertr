"use client";

import { cn } from "cn";
import * as React from "react";

const ItemGroup = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        role="list"
        data-slot="item-group"
        className={cn(
            "group/item-group flex w-full flex-col gap-4 has-data-[size=sm]:gap-2.5 has-data-[size=xs]:gap-2",
            className,
        )}
        {...props}
    />
);

export { ItemGroup };
