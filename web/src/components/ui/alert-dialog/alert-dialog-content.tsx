"use client";

import * as React from "react";

import { AlertDialog } from "@/components/ui/alert-dialog/alert-dialog";

const AlertDialogContent = ({
    className,
    size = "default",
    children,
    ...props
}: React.ComponentProps<typeof AlertDialog>) => (
    <AlertDialog className={className} size={size} {...props}>
        {children}
    </AlertDialog>
);

export { AlertDialogContent };
