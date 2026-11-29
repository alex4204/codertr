"use client";

import { cn } from "cn";
import * as React from "react";

const SidebarMenuSubItem = ({
    className,
    ...props
}: React.ComponentProps<"li">) => (
    <li
        data-slot="sidebar-menu-sub-item"
        data-sidebar="menu-sub-item"
        className={cn("group/menu-sub-item relative", className)}
        {...props}
    />
);

export { SidebarMenuSubItem };
