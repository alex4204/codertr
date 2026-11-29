"use client";

import * as React from "react";
import { SubmenuTrigger as SubmenuTriggerPrimitive } from "react-aria-components";

const ContextMenuSub = ({
    ...props
}: React.ComponentProps<typeof SubmenuTriggerPrimitive>) => (
    <SubmenuTriggerPrimitive data-slot="context-menu-sub" {...props} />
);

export { ContextMenuSub };
