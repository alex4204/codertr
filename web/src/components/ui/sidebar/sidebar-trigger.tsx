"use client";

import { ViewColumnsIcon as PanelLeftIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";
import { useSidebar } from "@/components/ui/sidebar/sidebar-shared";

const SidebarTrigger = ({
    className,
    onPress,
    ...props
}: React.ComponentProps<typeof Button>) => {
    const { toggleSidebar } = useSidebar();
    return (
        <Button
            data-sidebar="trigger"
            data-slot="sidebar-trigger"
            variant="ghost"
            size="icon-sm"
            className={cn(className)}
            onPress={(event) => {
                onPress?.(event);
                toggleSidebar();
            }}
            {...props}
        >
            <PanelLeftIcon />
            <span className="sr-only">Toggle Sidebar</span>
        </Button>
    );
};

export { SidebarTrigger };
