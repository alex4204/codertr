"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import {
    ToggleButton as TogglePrimitive,
    type ToggleButtonProps,
} from "react-aria-components";

import { toggleVariants } from "@/components/ui/toggle/toggle-variants";

const Toggle = ({
    className,
    variant = "default",
    size = "default",
    ...props
}: ToggleButtonProps & VariantProps<typeof toggleVariants>) => (
    <TogglePrimitive
        data-slot="toggle"
        className={cn(toggleVariants({ variant, size, className }))}
        {...props}
    />
);

export { Toggle, toggleVariants };
