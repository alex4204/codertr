"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";
import {
    Button as ButtonPrimitive,
    Link as LinkPrimitive,
} from "react-aria-components";

import {
    type SidebarButtonProps,
    useSidebar,
    sidebarMenuButtonVariants,
} from "@/components/ui/sidebar/sidebar-shared";
import { Tooltip } from "@/components/ui/tooltip/tooltip";
import { TooltipTrigger } from "@/components/ui/tooltip/tooltip-trigger";

const SidebarMenuButton = ({
    isActive = false,
    variant = "default",
    size = "default",
    tooltip,
    className,
    ...props
}: SidebarButtonProps & {
    isActive?: boolean;
    tooltip?: string | React.ComponentProps<typeof Tooltip>;
} & VariantProps<typeof sidebarMenuButtonVariants>) => {
    const { isMobile, state } = useSidebar();
    const comp =
        props.href !== undefined ? (
            <LinkPrimitive
                data-slot="sidebar-menu-button"
                data-sidebar="menu-button"
                data-size={size}
                data-active={isActive}
                className={cn(
                    sidebarMenuButtonVariants({ variant, size }),
                    className,
                )}
                {...props}
            />
        ) : (
            <ButtonPrimitive
                data-slot="sidebar-menu-button"
                data-sidebar="menu-button"
                data-size={size}
                data-active={isActive}
                className={cn(
                    sidebarMenuButtonVariants({ variant, size }),
                    className,
                )}
                {...props}
            />
        );
    if (!tooltip) {
        return comp;
    }
    if (typeof tooltip === "string") {
        tooltip = {
            children: tooltip,
        };
    }
    return (
        <TooltipTrigger isDisabled={state !== "collapsed" || isMobile}>
            {comp}
            <Tooltip placement="right" {...tooltip} />
        </TooltipTrigger>
    );
};

export { SidebarMenuButton };
