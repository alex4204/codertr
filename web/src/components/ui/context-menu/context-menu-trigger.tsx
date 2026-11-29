"use client";

import * as React from "react";
import { MenuTrigger as MenuTriggerPrimitive } from "react-aria-components";

const ContextMenuTrigger = ({
    ...props
}: Omit<React.ComponentProps<typeof MenuTriggerPrimitive>, "trigger">) => (
    <MenuTriggerPrimitive
        data-slot="context-menu"
        trigger="contextMenu"
        {...props}
    />
);

export { ContextMenuTrigger };
