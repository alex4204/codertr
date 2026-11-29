"use client";

import { cn } from "cn";
import * as React from "react";
import { TabPanel as TabPanelPrimitive } from "react-aria-components";

const TabsContent = ({
    className,
    ...props
}: React.ComponentProps<typeof TabPanelPrimitive>) => (
    <TabPanelPrimitive
        data-slot="tabs-content"
        className={cn("flex-1 text-sm outline-none", className)}
        {...props}
    />
);

export { TabsContent };
