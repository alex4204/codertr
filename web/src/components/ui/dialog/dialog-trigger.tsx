"use client";

import {
    DialogTrigger as DialogTriggerPrimitive,
    type DialogTriggerProps as DialogTriggerPrimitiveProps,
} from "react-aria-components";

const DialogTrigger = ({ ...props }: DialogTriggerPrimitiveProps) => (
    <DialogTriggerPrimitive data-slot="dialog-trigger" {...props} />
);

export { DialogTrigger };
