"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Breadcrumbs as BreadcrumbsPrimitive,
    type BreadcrumbsProps,
} from "react-aria-components";

const BreadcrumbList = <T extends object>({
    className,
    ...props
}: BreadcrumbsProps<T>) => (
    <BreadcrumbsPrimitive
        data-slot="breadcrumb-list"
        className={cn(
            "flex flex-wrap items-center gap-1.5 text-sm wrap-break-word text-muted-foreground sm:gap-2.5",
            className,
        )}
        {...props}
    />
);

export { BreadcrumbList };
