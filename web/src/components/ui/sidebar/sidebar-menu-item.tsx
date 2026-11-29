"use client";

import { cn } from "cn";
import * as React from "react";

const SidebarMenuItem = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="sidebar-menu-item"
        data-sidebar="menu-item"
        className={cn("group/menu-item relative", className)}
        {...props}
    />
);

export { SidebarMenuItem };
