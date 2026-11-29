import { cn } from "cn";
import * as React from "react";

const Message = ({
    className,
    align = "start",
    ...props
}: React.ComponentProps<"div"> & {
    align?: "start" | "end";
}) => (
    <div
        data-slot="message"
        data-align={align}
        className={cn(
            "group/message relative flex w-full min-w-0 gap-2 text-sm data-[align=end]:flex-row-reverse",
            className,
        )}
        {...props}
    />
);

export { Message };
