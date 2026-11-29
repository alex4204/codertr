"use client";

import * as React from "react";
import { MenuTrigger as MenuTriggerPrimitive } from "react-aria-components";

const DropdownMenuTrigger = ({
    ...props
}: React.ComponentProps<typeof MenuTriggerPrimitive>) => (
    <MenuTriggerPrimitive data-slot="dropdown-menu-trigger" {...props} />
);

export { DropdownMenuTrigger };
