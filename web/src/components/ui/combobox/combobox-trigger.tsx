"use client";

import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    Button as ButtonPrimitive,
    type ButtonProps,
} from "react-aria-components";

const ComboboxTrigger = ({
    className,
    children,
    ...props
}: Omit<ButtonProps, "children"> & {
    children?: React.ReactNode;
}) => (
    <ButtonPrimitive
        data-slot="combobox-trigger"
        className={cn("[&_svg:not([class*='size-'])]:size-4", className)}
        {...props}
    >
        {children}
        <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
    </ButtonPrimitive>
);

export { ComboboxTrigger };
