"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";
import { Link as LinkPrimitive, type LinkProps } from "react-aria-components";

import { itemVariants } from "@/components/ui/item/item-variants";

const Item = ({
    className,
    variant = "default",
    size = "default",
    ...props
}: Omit<LinkProps, "children"> &
    React.HTMLAttributes<HTMLElement> &
    VariantProps<typeof itemVariants>) => {
    const Element = "href" in props ? LinkPrimitive : "div";
    return (
        <Element
            data-slot="item"
            data-variant={variant}
            data-size={size}
            className={cn(itemVariants({ variant, size, className }))}
            {...props}
        />
    );
};

export { Item };
