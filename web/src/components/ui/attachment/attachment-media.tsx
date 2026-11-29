import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { attachmentMediaVariants } from "@/components/ui/attachment/attachment-shared";

const AttachmentMedia = ({
    className,
    variant = "icon",
    ...props
}: React.ComponentProps<"div"> &
    VariantProps<typeof attachmentMediaVariants>) => (
    <div
        data-slot="attachment-media"
        data-variant={variant}
        className={cn(attachmentMediaVariants({ variant }), className)}
        {...props}
    />
);

export { AttachmentMedia };
