"use client";

import { cn } from "cn";
import * as React from "react";
import { Heading } from "react-aria-components";

const PopoverTitle = ({
    className,
    ...props
}: React.ComponentProps<typeof Heading>) => (
    <Heading
        data-slot="popover-title"
        className={cn("font-medium", className)}
        {...props}
    />
);

export { PopoverTitle };
