"use client";

import * as React from "react";
import {
    Focusable,
    TooltipTrigger as TooltipTriggerPrimitive,
} from "react-aria-components";

const TooltipTrigger = ({
    delay = 0,
    children,
    ...props
}: React.ComponentProps<typeof TooltipTriggerPrimitive>) => {
    const [trigger, tooltip] = React.Children.toArray(children);
    return (
        <TooltipTriggerPrimitive
            data-slot="tooltip-trigger"
            delay={delay}
            {...props}
        >
            <Focusable>
                {trigger as React.ComponentProps<typeof Focusable>["children"]}
            </Focusable>
            {tooltip}
        </TooltipTriggerPrimitive>
    );
};

export { TooltipTrigger };
