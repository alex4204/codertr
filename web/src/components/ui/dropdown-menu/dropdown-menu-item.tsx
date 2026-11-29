"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    MenuItem as MenuItemPrimitive,
    type MenuItemProps as MenuItemPrimitiveProps,
} from "react-aria-components";

import { dropdownMenuItemVariants } from "@/components/ui/dropdown-menu/dropdown-menu-shared";

const DropdownMenuItem = ({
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
        data-slot="dropdown-menu-item"
        data-inset={inset}
        data-variant={variant}
        textValue={typeof children === "string" ? children : props.textValue}
        className={composeRenderProps(
            className,
            (className, { selectionMode }) =>
                cn(dropdownMenuItemVariants({ selectionMode }), className),
        )}
        {...props}
    >
        {composeRenderProps(
            children,
            (children, { isSelected, selectionMode }) => (
                <>
                    {selectionMode !== "none" ? (
                        <span
                            className="pointer-events-none absolute right-2 flex items-center justify-center"
                            data-slot={
                                selectionMode === "single"
                                    ? "dropdown-menu-radio-item-indicator"
                                    : "dropdown-menu-checkbox-item-indicator"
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

export { DropdownMenuItem };
