"use client";

import { cn } from "cn";
import * as React from "react";
import { Tabs as TabsPrimitive } from "react-aria-components";

const Tabs = ({
    className,
    ...props
}: React.ComponentProps<typeof TabsPrimitive>) => (
    <TabsPrimitive
        data-slot="tabs"
        className={cn(
            "group/tabs flex gap-2 data-horizontal:flex-col",
            className,
        )}
        {...props}
    />
);

export { Tabs };
