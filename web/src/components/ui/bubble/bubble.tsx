import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { bubbleVariants } from "@/components/ui/bubble/bubble-shared";

const Bubble = ({
    variant = "default",
    align = "start",
    className,
    ...props
}: React.ComponentProps<"div"> &
    VariantProps<typeof bubbleVariants> & {
        align?: "start" | "end";
    }) => (
    <div
        data-slot="bubble"
        data-variant={variant}
        data-align={align}
        className={cn(bubbleVariants({ variant }), className)}
        {...props}
    />
);

export { Bubble };
