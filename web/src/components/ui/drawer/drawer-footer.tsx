"use client";

import { cn } from "cn";
import * as React from "react";

const DrawerFooter = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="drawer-footer"
        className={cn(
            "mt-auto flex shrink-0 flex-col gap-2 p-4 pt-0",
            className,
        )}
        {...props}
    />
);

export { DrawerFooter };
