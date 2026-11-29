"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";
import {
    ToggleButton as TogglePrimitive,
    type ToggleButtonProps,
} from "react-aria-components";

import { toggleVariants } from "@/components/ui/toggle/toggle-variants";
import { ToggleGroupContext } from "@/components/ui/toggle-group/toggle-group-shared";

const ToggleGroupItem = ({
    className,
    children,
    variant = "default",
    size = "default",
    ...props
}: ToggleButtonProps & VariantProps<typeof toggleVariants>) => {
    const context = React.useContext(ToggleGroupContext);
    return (
        <TogglePrimitive
            data-slot="toggle-group-item"
            data-variant={context.variant || variant}
            data-size={context.size || size}
            data-spacing={context.spacing}
            className={cn(
                "shrink-0 group-data-[spacing=0]/toggle-group:rounded-none group-data-[spacing=0]/toggle-group:px-2 group-data-[spacing=0]/toggle-group:shadow-none focus:z-10 focus-visible:z-10 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-end]:pr-1.5 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-start]:pl-1.5 group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-l-md group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-md group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-r-md group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-md data-[state=on]:bg-muted group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-l-0 group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-l group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t",
                toggleVariants({
                    variant: context.variant || variant,
                    size: context.size || size,
                }),
                className,
            )}
            {...props}
        >
            {children}
        </TogglePrimitive>
    );
};

export { ToggleGroupItem };
