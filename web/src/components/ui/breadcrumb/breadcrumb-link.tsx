"use client";

import { cn } from "cn";
import * as React from "react";
import { Link as LinkPrimitive, type LinkProps } from "react-aria-components";

const BreadcrumbLink = ({ className, render, ...props }: LinkProps) => (
    <LinkPrimitive
        data-slot="breadcrumb-link"
        className={cn("transition-colors hover:text-foreground", className)}
        render={render}
        {...props}
    />
);

export { BreadcrumbLink };
