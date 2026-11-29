"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";
import {
    Link as LinkPrimitive,
    type LinkProps as LinkPrimitiveProps,
} from "react-aria-components";

import { buttonVariants } from "@/components/ui/button/button-variants";

const LinkButton = ({
    className,
    variant = "default",
    size = "default",
    ...props
}: Omit<LinkPrimitiveProps, "className"> &
    VariantProps<typeof buttonVariants> & {
        className?: string;
    }) => (
    <LinkPrimitive
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
    />
);

export { LinkButton };
