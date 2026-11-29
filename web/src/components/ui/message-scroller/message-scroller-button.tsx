"use client";

import { ArrowDownIcon } from "@heroicons/react/24/outline";
import { MessageScroller as MessageScrollerPrimitive } from "@shadcn/react/message-scroller";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const MessageScrollerButton = ({
    direction = "end",
    className,
    children,
    render,
    variant = "secondary",
    size = "icon-sm",
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Button> &
    Pick<React.ComponentProps<typeof Button>, "variant" | "size">) => (
    <MessageScrollerPrimitive.Button
        data-slot="message-scroller-button"
        data-direction={direction}
        data-variant={variant}
        data-size={size}
        direction={direction}
        className={cn(
            "absolute inset-s-1/2 -translate-x-1/2 border-border bg-background text-foreground transition-[translate,scale,opacity] duration-200 hover:bg-muted hover:text-foreground data-[active=false]:pointer-events-none data-[active=false]:scale-95 data-[active=false]:opacity-0 data-[active=false]:duration-400 data-[active=false]:ease-[cubic-bezier(0.7,0,0.84,0)] data-[active=true]:translate-y-0 data-[active=true]:scale-100 data-[active=true]:opacity-100 data-[active=true]:ease-[cubic-bezier(0.23,1,0.32,1)] data-[direction=end]:bottom-4 data-[direction=end]:data-[active=false]:translate-y-full data-[direction=start]:top-4 data-[direction=start]:data-[active=false]:-translate-y-full rtl:translate-x-1/2 data-[direction=start]:[&_svg]:rotate-180",
            className,
        )}
        render={render ?? <Button variant={variant} size={size} />}
        {...props}
    >
        {children ?? (
            <>
                <ArrowDownIcon />
                <span className="sr-only">
                    {direction === "end" ? "Scroll to end" : "Scroll to start"}
                </span>
            </>
        )}
    </MessageScrollerPrimitive.Button>
);

export { MessageScrollerButton };
