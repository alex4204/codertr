import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { alertVariants } from "@/components/ui/alert/alert-variants";

const Alert = ({
    className,
    variant,
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) => (
    <div
        data-slot="alert"
        role="alert"
        className={cn(alertVariants({ variant }), className)}
        {...props}
    />
);

export { Alert };
