"use client";

import * as React from "react";
import { SubmenuTrigger as SubmenuTriggerPrimitive } from "react-aria-components";

const DropdownMenuSub = ({
    ...props
}: React.ComponentProps<typeof SubmenuTriggerPrimitive>) => (
    <SubmenuTriggerPrimitive data-slot="dropdown-menu-sub" {...props} />
);

export { DropdownMenuSub };
