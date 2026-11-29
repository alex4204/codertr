import { cn } from "cn";
import * as React from "react";

const AttachmentGroup = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="attachment-group"
        className={cn(
            "flex min-w-0 scroll-fade-x snap-x snap-mandatory scroll-px-1 scrollbar-none gap-3 overflow-x-auto overscroll-x-contain py-1 *:data-[slot=attachment]:flex-none *:data-[slot=attachment]:snap-start",
            className,
        )}
        {...props}
    />
);

export { AttachmentGroup };
