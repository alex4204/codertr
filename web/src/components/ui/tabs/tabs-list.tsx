"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";
import { TabList as TabListPrimitive } from "react-aria-components";

import { tabsListVariants } from "@/components/ui/tabs/tabs-shared";

const TabsList = ({
    className,
    variant = "default",
    ...props
}: React.ComponentProps<typeof TabListPrimitive> &
    VariantProps<typeof tabsListVariants>) => (
    <TabListPrimitive
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(tabsListVariants({ variant }), className)}
        {...props}
    />
);

export { TabsList };
