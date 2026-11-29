"use client";

import {
    CheckIcon,
    ClipboardDocumentIcon as CopyIcon,
} from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const CodeBlockCopyButton = ({
    value,
    variant = "ghost",
    size = "icon-xs",
    className,
    onPress,
    ...props
}: React.ComponentProps<typeof Button> & {
    value: string;
}) => {
    const [copied, setCopied] = React.useState(false);
    React.useEffect(() => {
        if (!copied) {
            return;
        }
        const timeout = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timeout);
    }, [copied]);
    return (
        <>
            <Button
                data-slot="code-block-copy-button"
                data-copied={copied || undefined}
                variant={variant}
                size={size}
                aria-label={copied ? "Copied" : "Copy"}
                className={cn(className)}
                onPress={(event) => {
                    onPress?.(event);
                    navigator.clipboard
                        .writeText(value)
                        .then(() => setCopied(true))
                        .catch(() => {});
                }}
                {...props}
            >
                {copied ? <CheckIcon /> : <CopyIcon />}
            </Button>
            <span aria-live="polite" className="sr-only">
                {copied ? "Copied" : ""}
            </span>
        </>
    );
};

export { CodeBlockCopyButton };
