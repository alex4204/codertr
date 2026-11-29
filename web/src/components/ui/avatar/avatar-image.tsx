"use client";

import { cn } from "cn";
import * as React from "react";

import type { ImageState } from "@/components/ui/avatar/avatar-shared";

const AvatarImage = ({ className, ...props }: React.ComponentProps<"img">) => {
    const [state, setState] = React.useState<ImageState>(
        props.src ? "loading" : "error",
    );
    return (
        // Avatars intentionally accept arbitrary external src URLs and native load/error events.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            data-slot="avatar-image"
            alt={props.alt || ""}
            data-state={state}
            onLoad={() => setState("loaded")}
            onError={() => setState("error")}
            className={cn(
                "peer aspect-square size-full rounded-full object-cover data-[state=error]:hidden",
                className,
            )}
            {...props}
        />
    );
};

export { AvatarImage };
