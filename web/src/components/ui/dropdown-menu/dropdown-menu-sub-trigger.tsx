"use client";

import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    MenuItem as MenuItemPrimitive,
    type MenuItemProps as MenuItemPrimitiveProps,
} from "react-aria-components";

const DropdownMenuSubTrigger = ({
    className,
    inset,
    children,
    ...props
}: MenuItemPrimitiveProps<object> & {
    inset?: boolean;
}) => (
    <MenuItemPrimitive
        data-slot="dropdown-menu-sub-trigger"
        data-inset={inset}
        textValue={typeof children === "string" ? children : props.textValue}
        className={cn(
            "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-inset:pl-8 data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className,
        )}
        {...props}
    >
        {composeRenderProps(children, (children) => (
            <>
                {children}
                <ChevronRightIcon className="ml-auto" />
            </>
        ))}
    </MenuItemPrimitive>
);

export { DropdownMenuSubTrigger };
