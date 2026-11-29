"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { cn } from "cn";
import * as React from "react";

const DrawerTitle = ({ className, ...props }: DrawerPrimitive.Title.Props) => (
    <DrawerPrimitive.Title
        data-slot="drawer-title"
        className={cn("font-heading font-medium text-foreground", className)}
        {...props}
    />
);

export { DrawerTitle };
