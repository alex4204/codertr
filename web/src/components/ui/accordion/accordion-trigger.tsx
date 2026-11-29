"use client";

import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    Heading as AccordionHeaderPrimitive,
    Button as AccordionTriggerPrimitive,
    type ButtonProps,
} from "react-aria-components";

const AccordionTrigger = ({
    className,
    children,
    ...props
}: Omit<ButtonProps, "children"> & {
    children: React.ReactNode;
}) => (
    <AccordionHeaderPrimitive className="flex">
        <AccordionTriggerPrimitive
            slot="trigger"
            data-slot="accordion-trigger"
            className={cn(
                "group/accordion-trigger relative flex flex-1 items-start justify-between rounded-md border border-transparent py-4 text-left text-sm font-medium transition-all outline-none hover:underline focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:after:border-ring disabled:pointer-events-none disabled:opacity-50 **:data-[slot=accordion-trigger-icon]:ml-auto **:data-[slot=accordion-trigger-icon]:size-4 **:data-[slot=accordion-trigger-icon]:text-muted-foreground",
                className,
            )}
            {...props}
        >
            {children}
            <ChevronDownIcon
                data-slot="accordion-trigger-icon"
                className="pointer-events-none shrink-0 group-aria-expanded/accordion-trigger:hidden"
            />
            <ChevronUpIcon
                data-slot="accordion-trigger-icon"
                className="pointer-events-none hidden shrink-0 group-aria-expanded/accordion-trigger:inline"
            />
        </AccordionTriggerPrimitive>
    </AccordionHeaderPrimitive>
);

export { AccordionTrigger };
