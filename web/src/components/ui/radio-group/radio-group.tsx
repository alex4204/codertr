"use client";

import { cn } from "cn";
import {
    RadioGroup as RadioGroupPrimitive,
    type RadioGroupProps,
} from "react-aria-components";

const RadioGroup = ({ className, ...props }: RadioGroupProps) => (
    <RadioGroupPrimitive
        data-slot="radio-group"
        className={cn("grid w-full gap-3", className)}
        {...props}
    />
);

export { RadioGroup };
