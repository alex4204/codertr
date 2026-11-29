"use client";

import {
    Button as CollapsibleTriggerPrimitive,
    type ButtonProps,
} from "react-aria-components";

const CollapsibleTrigger = ({ ...props }: ButtonProps) => (
    <CollapsibleTriggerPrimitive
        slot="trigger"
        data-slot="collapsible-trigger"
        {...props}
    />
);

export { CollapsibleTrigger };
