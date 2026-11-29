"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Disclosure as AccordionItemPrimitive,
    type DisclosureProps,
} from "react-aria-components";

const AccordionItem = ({ className, ...props }: DisclosureProps) => (
    <AccordionItemPrimitive
        data-slot="accordion-item"
        className={cn("not-last:border-b", className)}
        {...props}
    />
);

export { AccordionItem };
