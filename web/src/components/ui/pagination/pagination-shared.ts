import * as React from "react";

import { LinkButton } from "@/components/ui/button/link-button";

type PaginationLinkProps = {
    isActive?: boolean;
} & Omit<React.ComponentProps<typeof LinkButton>, "variant">;

export { type PaginationLinkProps };
