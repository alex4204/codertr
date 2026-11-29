"use client";

import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { fieldVariants } from "@/components/ui/field/field-shared";

const Field = ({
    className,
    orientation = "vertical",
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>) => (
    <div
        role="group"
        data-slot="field"
        data-orientation={orientation}
        className={cn(fieldVariants({ orientation }), className)}
        {...props}
    />
);

export { Field };
