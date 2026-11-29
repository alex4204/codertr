import { cn } from "cn";
import * as React from "react";

const CardContent = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="card-content"
        className={cn("flex flex-col gap-3 px-(--card-spacing)", className)}
        {...props}
    />
);

export { CardContent };
