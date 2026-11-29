"use client";

import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const DialogClose = ({
    className,
    variant = "outline",
    size = "default",
    ...props
}: React.ComponentProps<typeof Button>) => (
    <Button
        slot="close"
        data-slot="dialog-close"
        variant={variant}
        size={size}
        className={cn(className)}
        {...props}
    />
);

export { DialogClose };
