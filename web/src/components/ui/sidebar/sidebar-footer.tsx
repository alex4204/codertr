"use client";

import { cn } from "cn";
import * as React from "react";

const SidebarFooter = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="sidebar-footer"
        data-sidebar="footer"
        className={cn("flex flex-col gap-2 p-2", className)}
        {...props}
    />
);

export { SidebarFooter };
