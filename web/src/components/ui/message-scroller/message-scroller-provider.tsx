"use client";

import { MessageScroller as MessageScrollerPrimitive } from "@shadcn/react/message-scroller";
import * as React from "react";

const MessageScrollerProvider = (
    props: React.ComponentProps<typeof MessageScrollerPrimitive.Provider>,
) => <MessageScrollerPrimitive.Provider {...props} />;

export { MessageScrollerProvider };
