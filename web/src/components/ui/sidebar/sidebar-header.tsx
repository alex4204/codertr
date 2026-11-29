"use client";

import { cn } from "cn";
import * as React from "react";

const SidebarHeader = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="sidebar-header"
        data-sidebar="header"
        className={cn("flex flex-col gap-2 p-2", className)}
        {...props}
    />
);

export { SidebarHeader };
