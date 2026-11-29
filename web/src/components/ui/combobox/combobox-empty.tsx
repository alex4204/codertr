"use client";

import { cn } from "cn";
import * as React from "react";

const ComboboxEmpty = ({
    className,
    ...props
}: React.ComponentProps<"div">) => (
    <div
        data-slot="combobox-empty"
        className={cn(
            "hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/combobox-content:flex",
            className,
        )}
        {...props}
    />
);

export { ComboboxEmpty };
