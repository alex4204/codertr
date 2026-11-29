"use client";

import { cn } from "cn";
import * as React from "react";

const AvatarGroup = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="avatar-group"
        className={cn(
            "group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background",
            className,
        )}
        {...props}
    />
);

export { AvatarGroup };
