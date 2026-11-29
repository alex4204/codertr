"use client";

import { cn } from "cn";
import * as React from "react";

const CodeBlockFooter = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="code-block-footer"
        className={cn(
            "flex min-w-0 shrink-0 items-center gap-2 px-4 pb-4 text-muted-foreground group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pb-3",
            className,
        )}
        {...props}
    />
);

export { CodeBlockFooter };
