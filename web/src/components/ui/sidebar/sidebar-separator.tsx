"use client";

import { cn } from "cn";
import * as React from "react";

import { Separator } from "@/components/ui/separator";

const SidebarSeparator = ({
    className,
    ...props
}: React.ComponentProps<typeof Separator>) => (
    <Separator
        data-slot="sidebar-separator"
        data-sidebar="separator"
        className={cn("mx-2 w-auto bg-sidebar-border", className)}
        {...props}
    />
);

export { SidebarSeparator };
