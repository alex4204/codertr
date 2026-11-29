"use client";

import * as React from "react";
import {
    DialogTrigger as SheetTriggerPrimitive,
    type DialogTriggerProps as SheetTriggerPrimitiveProps,
} from "react-aria-components";

const SheetTrigger = ({ ...props }: SheetTriggerPrimitiveProps) => (
    <SheetTriggerPrimitive data-slot="sheet-trigger" {...props} />
);

export { SheetTrigger };
