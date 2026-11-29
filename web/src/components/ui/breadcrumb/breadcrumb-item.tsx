"use client";

import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    Breadcrumb as BreadcrumbPrimitive,
    composeRenderProps,
    type BreadcrumbProps,
} from "react-aria-components";

const BreadcrumbItem = ({
    className,
    children,
    separatorClassName,
    ...props
}: BreadcrumbProps & {
    separatorClassName?: string;
}) => (
    <BreadcrumbPrimitive
        data-slot="breadcrumb-item"
        className={cn("inline-flex items-center gap-1.5", className)}
        {...props}
    >
        {composeRenderProps(children, (children, { isCurrent }) => (
            <>
                {children}
                {!isCurrent && (
                    <span
                        data-slot="breadcrumb-separator"
                        role="presentation"
                        aria-hidden="true"
                        className={cn("[&>svg]:size-3.5", separatorClassName)}
                    >
                        <ChevronRightIcon />
                    </span>
                )}
            </>
        ))}
    </BreadcrumbPrimitive>
);

export { BreadcrumbItem };
