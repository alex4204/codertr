"use client";

import { MessageScroller as MessageScrollerPrimitive } from "@shadcn/react/message-scroller";
import { cn } from "cn";
import * as React from "react";

const MessageScrollerContent = ({
    className,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Content>) => (
    <MessageScrollerPrimitive.Content
        data-slot="message-scroller-content"
        className={cn("flex h-max min-h-full flex-col gap-8", className)}
        {...props}
    />
);

export { MessageScrollerContent };
