"use client";

import * as React from "react";
import {
    DialogTrigger as AlertDialogTriggerPrimitive,
    type DialogTriggerProps as AlertDialogTriggerPrimitiveProps,
} from "react-aria-components";

const AlertDialogTrigger = ({ ...props }: AlertDialogTriggerPrimitiveProps) => (
    <AlertDialogTriggerPrimitive data-slot="alert-dialog-trigger" {...props} />
);

export { AlertDialogTrigger };
