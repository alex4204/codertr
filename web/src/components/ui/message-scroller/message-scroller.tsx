"use client";

import { MessageScroller as MessageScrollerPrimitive } from "@shadcn/react/message-scroller";
import { cn } from "cn";
import * as React from "react";

const MessageScroller = ({
    className,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Root>) => (
    <MessageScrollerPrimitive.Root
        data-slot="message-scroller"
        className={cn(
            "group/message-scroller relative flex size-full min-h-0 flex-col overflow-hidden",
            className,
        )}
        {...props}
    />
);

export { MessageScroller };
