import { ChevronLeftIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { PaginationLink } from "@/components/ui/pagination/pagination-link";

const PaginationPrevious = ({
    className,
    text = "Previous",
    ...props
}: React.ComponentProps<typeof PaginationLink> & {
    text?: string;
}) => (
    <PaginationLink
        aria-label="Go to previous page"
        size="default"
        className={cn("pl-2!", className)}
        {...props}
    >
        <ChevronLeftIcon data-icon="inline-start" />
        <span className="hidden sm:block">{text}</span>
    </PaginationLink>
);

export { PaginationPrevious };
