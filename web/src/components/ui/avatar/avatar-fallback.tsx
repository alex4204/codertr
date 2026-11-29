"use client";

import { cn } from "cn";
import * as React from "react";

const AvatarFallback = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="avatar-fallback"
        className={cn(
            "flex size-full items-center justify-center rounded-full bg-muted text-sm text-muted-foreground group-data-[size=sm]/avatar:text-xs peer-data-[state=error]:flex peer-[*]:hidden",
            className,
        )}
        {...props}
    />
);

export { AvatarFallback };
