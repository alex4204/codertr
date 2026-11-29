"use client";

import { cn } from "cn";

const FieldLegend = ({
    className,
    variant = "legend",
    ...props
}: React.ComponentProps<"legend"> & {
    variant?: "legend" | "label";
}) => (
    <legend
        data-slot="field-legend"
        data-variant={variant}
        className={cn(
            "mb-3 font-medium data-[variant=label]:text-sm data-[variant=legend]:text-base",
            className,
        )}
        {...props}
    />
);

export { FieldLegend };
