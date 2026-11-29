"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";
import {
    Button as ButtonPrimitive,
    type ButtonProps as ButtonPrimitiveProps,
} from "react-aria-components";

import { buttonVariants } from "@/components/ui/button/button-variants";

const Button = ({
    className,
    variant = "default",
    size = "default",
    ...props
}: Omit<ButtonPrimitiveProps, "className"> &
    React.RefAttributes<HTMLButtonElement> &
    VariantProps<typeof buttonVariants> & {
        className?: string;
    }) => (
    <ButtonPrimitive
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
    />
);

export { Button };
