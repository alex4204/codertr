"use client";

import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const AlertDialogAction = ({
    className,
    ...props
}: React.ComponentProps<typeof Button>) => (
    <Button
        slot="close"
        data-slot="alert-dialog-action"
        className={cn(className)}
        {...props}
    />
);

export { AlertDialogAction };
