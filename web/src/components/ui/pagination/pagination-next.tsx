import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { PaginationLink } from "@/components/ui/pagination/pagination-link";

const PaginationNext = ({
    className,
    text = "Next",
    ...props
}: React.ComponentProps<typeof PaginationLink> & {
    text?: string;
}) => (
    <PaginationLink
        aria-label="Go to next page"
        size="default"
        className={cn("pr-2!", className)}
        {...props}
    >
        <span className="hidden sm:block">{text}</span>
        <ChevronRightIcon data-icon="inline-end" />
    </PaginationLink>
);

export { PaginationNext };
