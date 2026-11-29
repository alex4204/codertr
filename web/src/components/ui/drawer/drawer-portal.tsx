"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import * as React from "react";

const DrawerPortal = ({ ...props }: DrawerPrimitive.Portal.Props) => (
    <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
);

export { DrawerPortal };
