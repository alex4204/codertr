"use client";

import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const SheetClose = ({
    className,
    variant = "outline",
    size = "default",
    ...props
}: React.ComponentProps<typeof Button>) => (
    <Button
        slot="close"
        data-slot="sheet-close"
        variant={variant}
        size={size}
        className={cn(className)}
        {...props}
    />
);

export { SheetClose };
