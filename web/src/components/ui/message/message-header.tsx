import { cn } from "cn";
import * as React from "react";

const MessageHeader = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="message-header"
        className={cn(
            "flex max-w-full min-w-0 items-center px-3 text-xs font-medium text-muted-foreground group-has-data-[variant=ghost]/message:px-0",
            className,
        )}
        {...props}
    />
);

export { MessageHeader };
