"use client";

import { cn } from "cn";
import * as React from "react";

const Breadcrumb = ({ className, ...props }: React.ComponentProps<"nav">) => (
    <nav
        aria-label="breadcrumb"
        data-slot="breadcrumb"
        className={cn(className)}
        {...props}
    />
);

export { Breadcrumb };
