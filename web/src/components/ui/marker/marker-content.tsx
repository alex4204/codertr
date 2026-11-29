import { cn } from "cn";
import * as React from "react";

const MarkerContent = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="marker-content"
        className={cn(
            "min-w-0 wrap-break-word group-data-[variant=separator]/marker:flex-none group-data-[variant=separator]/marker:text-center *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
            className,
        )}
        {...props}
    />
);

export { MarkerContent };
