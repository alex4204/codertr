"use client";

import { cn } from "cn";
import * as React from "react";

import { Collapsible } from "@/components/ui/collapsible/collapsible";

const TraceCollapsible = ({
    className,
    ...props
}: Omit<React.ComponentProps<typeof Collapsible>, "isExpanded" | "className"> &
    (
        | {
              isExpanded?: undefined;
          }
        | {
              isExpanded: boolean;
              onExpandedChange: NonNullable<
                  React.ComponentProps<typeof Collapsible>["onExpandedChange"]
              >;
          }
    ) & {
        className?: string;
    }) => (
    <Collapsible
        data-slot="trace-collapsible"
        className={cn("flex w-full min-w-0 flex-col", className)}
        {...props}
    />
);

export { TraceCollapsible };
