"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    ListBoxItem as ListBoxItemPrimitive,
    type ListBoxItemProps,
} from "react-aria-components";

const ComboboxItem = <T extends object>({
    className,
    children,
    ...props
}: ListBoxItemProps<T>) => (
    <ListBoxItemPrimitive
        data-slot="combobox-item"
        textValue={typeof children === "string" ? children : undefined}
        className={cn(
            "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-focused:bg-accent data-focused:text-accent-foreground not-data-[variant=destructive]:data-focused:**:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className,
        )}
        {...props}
    >
        {composeRenderProps(children, (children, { isSelected }) => (
            <>
                {children}
                <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                    {isSelected ? (
                        <CheckIcon className="pointer-events-none" />
                    ) : null}
                </span>
            </>
        ))}
    </ListBoxItemPrimitive>
);

export { ComboboxItem };
