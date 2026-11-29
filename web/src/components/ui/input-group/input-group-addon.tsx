"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { inputGroupAddonVariants } from "@/components/ui/input-group/input-group-shared";

const InputGroupAddon = ({
    className,
    align = "inline-start",
    ...props
}: React.ComponentProps<"div"> &
    VariantProps<typeof inputGroupAddonVariants>) => (
    <div
        role="group"
        data-slot="input-group-addon"
        data-align={align}
        className={cn(inputGroupAddonVariants({ align }), className)}
        onClick={(e) => {
            if ((e.target as HTMLElement).closest("button")) {
                return;
            }
            e.currentTarget.parentElement?.querySelector("input")?.focus();
        }}
        {...props}
    />
);

export { InputGroupAddon };
