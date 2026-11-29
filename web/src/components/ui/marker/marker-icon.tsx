import { cn } from "cn";
import * as React from "react";

const MarkerIcon = ({ className, ...props }: React.ComponentProps<"span">) => (
    <span
        data-slot="marker-icon"
        aria-hidden="true"
        className={cn(
            "size-4 shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className,
        )}
        {...props}
    />
);

export { MarkerIcon };
