"use client";

import { cn } from "cn";
import * as React from "react";

const CodeBlockHeader = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="code-block-header"
        className={cn(
            "flex min-w-0 shrink-0 items-center gap-2 px-4 pt-4 text-muted-foreground group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pt-3 group-data-[variant=destructive]/code-block:text-destructive *:has-[>[data-slot=code-block-title]]:min-w-0",
            className,
        )}
        {...props}
    />
);

export { CodeBlockHeader };
