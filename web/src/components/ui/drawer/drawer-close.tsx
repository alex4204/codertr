"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import * as React from "react";

const DrawerClose = ({ ...props }: DrawerPrimitive.Close.Props) => (
    <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
);

export { DrawerClose };
