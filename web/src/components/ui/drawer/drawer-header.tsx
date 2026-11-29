"use client";

import { cn } from "cn";
import * as React from "react";

const DrawerHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="drawer-header"
        className={cn(
            "flex shrink-0 flex-col gap-0.5 p-4 pb-0 group-data-[swipe-axis=y]/drawer-popup:text-center md:gap-1.5 md:text-left",
            className,
        )}
        {...props}
    />
);

export { DrawerHeader };
