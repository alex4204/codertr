"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import * as React from "react";

const DrawerTrigger = ({ ...props }: DrawerPrimitive.Trigger.Props) => (
    <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
);

export { DrawerTrigger };
