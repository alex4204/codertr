"use client";

import { cn } from "cn";
import * as React from "react";
import {
    DisclosureGroup as AccordionPrimitive,
    type DisclosureGroupProps,
} from "react-aria-components";

const Accordion = ({ className, ...props }: DisclosureGroupProps) => (
    <AccordionPrimitive
        data-slot="accordion"
        className={cn("flex w-full flex-col", className)}
        {...props}
    />
);

export { Accordion };
