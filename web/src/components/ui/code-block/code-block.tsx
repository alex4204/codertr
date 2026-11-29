"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { codeBlockVariants } from "@/components/ui/code-block/code-block-variants";

const CodeBlock = ({
    className,
    variant = "default",
    size = "default",
    ...props
}: React.ComponentProps<"div"> &
    VariantProps<typeof codeBlockVariants> & {
        size?: "default" | "sm";
    }) => (
    <div
        data-slot="code-block"
        data-variant={variant}
        data-size={size}
        className={cn(codeBlockVariants({ variant }), className)}
        {...props}
    />
);

export { CodeBlock };
