import { cn } from "cn";
import * as React from "react";

const AlertDescription = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="alert-description"
        className={cn(
            "text-sm text-balance text-muted-foreground md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4",
            className,
        )}
        {...props}
    />
);

export { AlertDescription };
