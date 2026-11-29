"use client";

import { cn } from "cn";
import * as React from "react";

import { Separator } from "@/components/ui/separator";

const ItemSeparator = ({
    className,
    ...props
}: React.ComponentProps<typeof Separator>) => (
    <Separator
        data-slot="item-separator"
        orientation="horizontal"
        className={cn("my-2", className)}
        {...props}
    />
);

export { ItemSeparator };
