"use client";

import { cn } from "cn";
import * as React from "react";

import { Input } from "@/components/ui/input";

const SidebarInput = ({
    className,
    ...props
}: React.ComponentProps<typeof Input>) => (
    <Input
        data-slot="sidebar-input"
        data-sidebar="input"
        className={cn("h-8 w-full bg-background shadow-none", className)}
        {...props}
    />
);

export { SidebarInput };
