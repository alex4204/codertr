"use client";

import * as React from "react";
import { DialogTrigger, type DialogTriggerProps } from "react-aria-components";

const PopoverTrigger = ({ children, ...props }: DialogTriggerProps) => (
    <DialogTrigger data-slot="popover-trigger" {...props}>
        {children}
    </DialogTrigger>
);

export { PopoverTrigger };
