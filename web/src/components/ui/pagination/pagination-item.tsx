import * as React from "react";

const PaginationItem = ({ ...props }: React.ComponentProps<"li">) => (
    <li data-slot="pagination-item" {...props} />
);

export { PaginationItem };
