import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { attachmentVariants } from "@/components/ui/attachment/attachment-shared";

const Attachment = ({
    className,
    state = "done",
    size = "default",
    orientation = "horizontal",
    ...props
}: React.ComponentProps<"div"> &
    VariantProps<typeof attachmentVariants> & {
        state?: "idle" | "uploading" | "processing" | "error" | "done";
    }) => {
    const resolvedOrientation = orientation ?? "horizontal";
    return (
        <div
            data-slot="attachment"
            data-state={state}
            data-size={size}
            data-orientation={resolvedOrientation}
            className={cn(attachmentVariants({ size, orientation }), className)}
            {...props}
        />
    );
};

export { Attachment };
