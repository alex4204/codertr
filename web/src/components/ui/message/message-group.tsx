import { cn } from "cn";
import * as React from "react";

const MessageGroup = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="message-group"
        className={cn("flex min-w-0 flex-col gap-2", className)}
        {...props}
    />
);

export { MessageGroup };
