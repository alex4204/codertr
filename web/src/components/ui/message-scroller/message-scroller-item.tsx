"use client";

import { MessageScroller as MessageScrollerPrimitive } from "@shadcn/react/message-scroller";
import { cn } from "cn";
import * as React from "react";

const MessageScrollerItem = ({
    className,
    scrollAnchor = false,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Item>) => (
    <MessageScrollerPrimitive.Item
        data-slot="message-scroller-item"
        scrollAnchor={scrollAnchor}
        className={cn(
            "min-w-0 shrink-0 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]",
            className,
        )}
        {...props}
    />
);

export { MessageScrollerItem };
