"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    ListBoxItem as ListBoxItemPrimitive,
} from "react-aria-components";

const SelectItem = ({
    className,
    children,
    ...props
}: React.ComponentProps<typeof ListBoxItemPrimitive>) => (
    <ListBoxItemPrimitive
        data-slot="select-item"
        textValue={typeof children === "string" ? children : undefined}
        className={cn(
            "relative flex w-full cursor-pointer items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-focused:bg-accent data-focused:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
            className,
        )}
        {...props}
    >
        {composeRenderProps(children, (children, { isSelected }) => (
            <>
                <span className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
                    {children}
                </span>
                <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                    {isSelected ? (
                        <CheckIcon className="pointer-events-none" />
                    ) : null}
                </span>
            </>
        ))}
    </ListBoxItemPrimitive>
);

export { SelectItem };
