import { cn } from "cn";
import * as React from "react";

import { LinkButton } from "@/components/ui/button/link-button";
import type { PaginationLinkProps } from "@/components/ui/pagination/pagination-shared";

const PaginationLink = ({
    className,
    isActive,
    size = "icon",
    ...props
}: PaginationLinkProps) => (
    <LinkButton
        variant={isActive ? "outline" : "ghost"}
        size={size}
        className={cn(className)}
        aria-current={isActive ? "page" : undefined}
        data-slot="pagination-link"
        data-active={isActive}
        {...props}
    />
);

export { PaginationLink };
