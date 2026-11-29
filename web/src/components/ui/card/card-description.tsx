import { cn } from "cn";
import * as React from "react";

const CardDescription = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="card-description"
        className={cn("text-sm text-muted-foreground", className)}
        {...props}
    />
);

export { CardDescription };
