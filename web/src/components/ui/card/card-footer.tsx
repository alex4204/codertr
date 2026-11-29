import { cn } from "cn";
import * as React from "react";

const CardFooter = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="card-footer"
        className={cn(
            "flex items-center rounded-b-xl px-(--card-spacing) [.border-t]:pt-(--card-spacing)",
            className,
        )}
        {...props}
    />
);

export { CardFooter };
