import { cn } from "cn";
import * as React from "react";

import { bubbleReactionsVariants } from "@/components/ui/bubble/bubble-shared";

const BubbleReactions = ({
    side = "bottom",
    align = "end",
    className,
    ...props
}: React.ComponentProps<"div"> & {
    align?: "start" | "end";
    side?: "top" | "bottom";
}) => (
    <div
        data-slot="bubble-reactions"
        data-align={align}
        data-side={side}
        className={cn(bubbleReactionsVariants({ side, align }), className)}
        {...props}
    />
);

export { BubbleReactions };
