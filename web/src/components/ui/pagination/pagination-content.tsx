import { cn } from "cn";
import * as React from "react";

const PaginationContent = ({
    className,
    ...props
}: React.ComponentProps<"ul">) => (
    <ul
        data-slot="pagination-content"
        className={cn("flex items-center gap-1", className)}
        {...props}
    />
);

export { PaginationContent };
