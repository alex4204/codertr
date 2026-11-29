import { cn } from "cn";
import * as React from "react";

const AttachmentDescription = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="attachment-description"
        className={cn(
            "mt-0.5 block min-w-0 truncate text-xs text-muted-foreground group-data-[state=error]/attachment:text-destructive/80",
            "max-w-full",
            className,
        )}
        {...props}
    />
);

export { AttachmentDescription };
