"use client";

import { cn } from "cn";
import * as React from "react";

const BreadcrumbPage = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="breadcrumb-page"
        role="link"
        aria-disabled="true"
        aria-current="page"
        className={cn("font-normal text-foreground", className)}
        {...props}
    />
);

export { BreadcrumbPage };
