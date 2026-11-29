"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    MenuItem,
    type MenuItemProps,
} from "react-aria-components";

const CommandItem = <T extends object>({
    className,
    children,
    textValue,
    ...props
}: MenuItemProps<T>) => (
    <MenuItem
        {...props}
        data-slot="command-item"
        className={cn(
            "group/command-item relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-lg! data-focused:bg-muted data-focused:text-foreground data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-selected:bg-muted data-selected:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-focused:**:[svg]:text-foreground data-selected:**:[svg]:text-foreground",
            className,
        )}
        textValue={
            textValue || (typeof children === "string" ? children : undefined)
        }
    >
        {composeRenderProps(children, (children) => (
            <>
                {children}
                <CheckIcon className="ml-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100" />
            </>
        ))}
    </MenuItem>
);

export { CommandItem };
