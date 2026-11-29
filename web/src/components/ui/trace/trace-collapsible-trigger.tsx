"use client";

import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    Button as ButtonPrimitive,
    type ButtonProps,
} from "react-aria-components";

import { TraceIcon } from "@/components/ui/trace/trace-icon";

const TraceCollapsibleTrigger = ({
    className,
    children,
    ...props
}: Omit<ButtonProps, "className" | "children" | "slot"> & {
    className?: string;
    children?: React.ReactNode;
}) => (
    <ButtonPrimitive
        slot="trigger"
        {...props}
        data-slot="trace-collapsible-trigger"
        className={cn(
            "group/trace-collapsible-trigger flex w-fit max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-md text-left text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 has-[[data-status=error]]:text-destructive",
            className,
        )}
    >
        {children}
        <TraceIcon className="transition-transform group-aria-expanded/trace-collapsible-trigger:rotate-90">
            <ChevronRightIcon />
        </TraceIcon>
    </ButtonPrimitive>
);

export { TraceCollapsibleTrigger };
