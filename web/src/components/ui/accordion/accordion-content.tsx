"use client";

import { cn } from "cn";
import * as React from "react";
import {
    DisclosurePanel as AccordionContentPrimitive,
    type DisclosurePanelProps,
} from "react-aria-components";

const AccordionContent = ({
    className,
    children,
    ...props
}: DisclosurePanelProps) => (
    <AccordionContentPrimitive
        data-slot="accordion-content"
        className="h-(--disclosure-panel-height) overflow-clip text-sm transition-[height] data-open:animate-accordion-down data-closed:animate-accordion-up"
        {...props}
    >
        <div
            className={cn(
                "pt-0 pb-4 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4",
                className,
            )}
        >
            {children}
        </div>
    </AccordionContentPrimitive>
);

export { AccordionContent };
