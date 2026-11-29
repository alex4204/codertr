"use client";

import { cn } from "cn";
import * as React from "react";

import { CodeBlockLine } from "@/components/ui/code-block/code-block-line";

const CodeBlockContent = ({
    className,
    children,
    style,
    wrap = false,
    lineNumbers = false,
    startLine = 1,
    ...props
}: React.ComponentProps<"pre"> & {
    wrap?: boolean;
    lineNumbers?: boolean;
    startLine?: number;
}) => (
    <pre
        data-slot="code-block-content"
        data-wrap={wrap || undefined}
        data-numbered={lineNumbers || undefined}
        dir="ltr"
        tabIndex={0}
        style={{ counterReset: `line ${startLine - 1}`, ...style }}
        className={cn(
            "min-h-0 min-w-0 scroll-fade-x scrollbar-thin overflow-auto px-4 py-4 text-start font-mono leading-relaxed outline-none group-has-data-[slot=code-block-footer]/code-block:pb-2 group-has-data-[slot=code-block-header]/code-block:pt-2 group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:py-3 group-data-[size=sm]/code-block:group-has-data-[slot=code-block-header]/code-block:pt-1.5 data-wrap:scroll-fade-y data-wrap:wrap-break-word data-wrap:whitespace-pre-wrap",
            className,
        )}
        {...props}
    >
        <code
            data-slot="code-block-code"
            className="grid min-h-lh min-w-max content-start in-data-numbered:grid-cols-[auto_1fr] in-data-wrap:min-w-0"
        >
            {lineNumbers && typeof children === "string"
                ? children
                      // Remove one trailing newline before splitting, avoiding a spurious empty final row.
                      .replace(/\n$/, "")
                      .split("\n")
                      .map((line, index) => (
                          <CodeBlockLine key={index}>{line}</CodeBlockLine>
                      ))
                : children}
        </code>
    </pre>
);

export { CodeBlockContent };
