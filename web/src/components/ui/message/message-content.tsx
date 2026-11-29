import { cn } from "cn";
import * as React from "react";

const MessageContent = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="message-content"
        className={cn(
            "flex w-full min-w-0 flex-col gap-2.5 wrap-break-word group-data-[align=end]/message:*:data-slot:self-end",
            className,
        )}
        {...props}
    />
);

export { MessageContent };
