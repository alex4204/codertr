import { cn } from "cn";
import * as React from "react";

const AttachmentContent = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="attachment-content"
        className={cn(
            "max-w-full min-w-0 flex-1 leading-tight group-data-[orientation=vertical]/attachment:px-1",
            className,
        )}
        {...props}
    />
);

export { AttachmentContent };
