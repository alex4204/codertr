import { cn } from "cn";
import * as React from "react";

const AlertTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="alert-title"
        className={cn(
            "font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
            className,
        )}
        {...props}
    />
);

export { AlertTitle };
