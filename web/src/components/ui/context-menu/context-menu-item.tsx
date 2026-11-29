"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    MenuItem as MenuItemPrimitive,
    type MenuItemProps as MenuItemPrimitiveProps,
} from "react-aria-components";

import { contextMenuItemVariants } from "@/components/ui/context-menu/context-menu-shared";

const ContextMenuItem = ({
    className,
    inset,
    variant = "default",
    children,
    ...props
}: MenuItemPrimitiveProps<object> & {
    inset?: boolean;
    variant?: "default" | "destructive";
}) => (
    <MenuItemPrimitive
        data-slot="context-menu-item"
        data-inset={inset}
        data-variant={variant}
        textValue={typeof children === "string" ? children : props.textValue}
        className={composeRenderProps(
            className,
            (className, { selectionMode }) =>
                cn(contextMenuItemVariants({ selectionMode }), className),
        )}
        {...props}
    >
        {composeRenderProps(
            children,
            (children, { isSelected, selectionMode }) => (
                <>
                    {selectionMode !== "none" ? (
                        <span
                            className="pointer-events-none absolute right-2"
                            data-slot={
                                selectionMode === "single"
                                    ? "context-menu-radio-item-indicator"
                                    : "context-menu-checkbox-item-indicator"
                            }
                        >
                            {isSelected ? <CheckIcon /> : null}
                        </span>
                    ) : null}
                    {children}
                </>
            ),
        )}
    </MenuItemPrimitive>
);

export { ContextMenuItem };
