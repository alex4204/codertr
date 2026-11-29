"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";
import {
    ToggleButtonGroup as ToggleGroupPrimitive,
    type ToggleButtonGroupProps,
} from "react-aria-components";

import { toggleVariants } from "@/components/ui/toggle/toggle-variants";
import { ToggleGroupContext } from "@/components/ui/toggle-group/toggle-group-shared";

const ToggleGroup = ({
    className,
    variant,
    size,
    spacing = 2,
    orientation = "horizontal",
    children,
    ...props
}: Omit<ToggleButtonGroupProps, "children"> &
    VariantProps<typeof toggleVariants> & {
        spacing?: number;
        orientation?: "horizontal" | "vertical";
        children?: React.ReactNode;
    }) => (
    <ToggleGroupPrimitive
        data-slot="toggle-group"
        data-variant={variant}
        data-size={size}
        data-spacing={spacing}
        orientation={orientation}
        style={
            {
                "--gap": `calc(var(--spacing) * ${spacing})`,
            } as React.CSSProperties
        }
        className={cn(
            "group/toggle-group flex w-fit flex-row items-center gap-(--gap) rounded-md data-[spacing=0]:data-[variant=outline]:shadow-xs data-vertical:flex-col data-vertical:items-stretch",
            className,
        )}
        {...props}
    >
        <ToggleGroupContext.Provider
            value={{ variant, size, spacing, orientation }}
        >
            {children}
        </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
);

export { ToggleGroup };
