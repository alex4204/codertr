import { cn } from "cn";
import * as React from "react";

const AlertAction = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="alert-action"
        className={cn("absolute top-2.5 right-3", className)}
        {...props}
    />
);

export { AlertAction };
