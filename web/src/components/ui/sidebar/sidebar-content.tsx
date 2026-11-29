"use client";

import { cn } from "cn";
import * as React from "react";

const SidebarContent = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="sidebar-content"
        data-sidebar="content"
        className={cn(
            "no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
            className,
        )}
        {...props}
    />
);

export { SidebarContent };
