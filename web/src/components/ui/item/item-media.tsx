"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { itemMediaVariants } from "@/components/ui/item/item-variants";

const ItemMedia = ({
    className,
    variant = "default",
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>) => (
    <div
        data-slot="item-media"
        data-variant={variant}
        className={cn(itemMediaVariants({ variant, className }))}
        {...props}
    />
);

export { ItemMedia };
