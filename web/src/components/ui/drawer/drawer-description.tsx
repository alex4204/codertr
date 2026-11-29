"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { cn } from "cn";
import * as React from "react";

const DrawerDescription = ({
    className,
    ...props
}: DrawerPrimitive.Description.Props) => (
    <DrawerPrimitive.Description
        data-slot="drawer-description"
        className={cn("text-sm text-balance text-muted-foreground", className)}
        {...props}
    />
);

export { DrawerDescription };
