"use client";

import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const AlertDialogCancel = ({
    className,
    variant = "outline",
    size = "default",
    ...props
}: React.ComponentProps<typeof Button>) => (
    <Button
        slot="close"
        data-slot="alert-dialog-cancel"
        className={cn(className)}
        variant={variant}
        size={size}
        {...props}
    />
);

export { AlertDialogCancel };
