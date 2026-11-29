"use client";

import {
    DisclosurePanel as CollapsibleContentPrimitive,
    type DisclosurePanelProps,
} from "react-aria-components";

const CollapsibleContent = ({ ...props }: DisclosurePanelProps) => (
    <CollapsibleContentPrimitive data-slot="collapsible-content" {...props} />
);

export { CollapsibleContent };
