"use client";

import {
    PreviewTrigger as PreviewTriggerPrimitive,
    type PreviewTriggerProps,
} from "react-aria-components";

const HoverCardTrigger = ({ children, ...props }: PreviewTriggerProps) => (
    <PreviewTriggerPrimitive data-slot="hover-card-trigger" {...props}>
        {children}
    </PreviewTriggerPrimitive>
);

export { HoverCardTrigger };
