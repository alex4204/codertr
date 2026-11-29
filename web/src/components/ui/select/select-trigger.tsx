"use client";

import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import { Button as ButtonPrimitive } from "react-aria-components";

const SelectTrigger = ({
    className,
    size = "default",
    children,
    ...props
}: Omit<React.ComponentProps<typeof ButtonPrimitive>, "children"> & {
    children?: React.ReactNode;
    size?: "sm" | "default";
}) => (
    <ButtonPrimitive
        data-slot="select-trigger"
        data-size={size}
        className={cn(
            "flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-md border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=default]:h-9 data-[size=sm]:h-8 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className,
        )}
        {...props}
    >
        {children}
        <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
    </ButtonPrimitive>
);

export { SelectTrigger };
