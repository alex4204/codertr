"use client";

import { cn } from "cn";
import * as React from "react";

import { CollapsibleContent } from "@/components/ui/collapsible/collapsible-content";

const TraceCollapsibleContent = ({
    className,
    children,
    ...props
}: Omit<
    React.ComponentProps<typeof CollapsibleContent>,
    "className" | "children"
> & {
    className?: string;
    children?: React.ReactNode;
}) => (
    <CollapsibleContent
        data-slot="trace-collapsible-content"
        className="h-(--disclosure-panel-height) min-w-0 overflow-clip transition-[height] duration-200"
        {...props}
    >
        <div
            data-slot="trace-collapsible-content-inner"
            className={cn(
                "mt-2 mb-1 ml-[calc(--spacing(2)-1px)] min-w-0 border-l pr-1 pl-4 leading-relaxed wrap-break-word text-muted-foreground",
                className,
            )}
        >
            {children}
        </div>
    </CollapsibleContent>
);

export { TraceCollapsibleContent };
