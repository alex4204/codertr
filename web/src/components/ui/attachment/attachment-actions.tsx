import { cn } from "cn";
import * as React from "react";

const AttachmentActions = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="attachment-actions"
        className={cn(
            "relative z-20 flex shrink-0 items-center group-data-[orientation=vertical]/attachment:absolute group-data-[orientation=vertical]/attachment:top-3 group-data-[orientation=vertical]/attachment:right-3 group-data-[orientation=vertical]/attachment:gap-1",
            className,
        )}
        {...props}
    />
);

export { AttachmentActions };
