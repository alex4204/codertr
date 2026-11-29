"use client";

import { cn } from "cn";
import * as React from "react";

const Avatar = ({
    className,
    size = "default",
    ...props
}: React.ComponentProps<"div"> & {
    size?: "default" | "sm" | "lg";
}) => (
    <div
        data-slot="avatar"
        data-size={size}
        className={cn(
            "group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 dark:after:mix-blend-lighten",
            className,
        )}
        {...props}
    />
);

export { Avatar };
