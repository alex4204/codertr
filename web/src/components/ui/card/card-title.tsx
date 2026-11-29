import { cn } from "cn";
import * as React from "react";

const CardTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="card-title"
        className={cn(
            "font-heading text-base leading-normal font-medium group-data-[size=sm]/card:text-sm",
            className,
        )}
        {...props}
    />
);

export { CardTitle };
