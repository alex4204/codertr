"use client";

import * as React from "react";
import {
    MenuSection as MenuSectionPrimitive,
    type MenuSectionProps as MenuSectionPrimitiveProps,
} from "react-aria-components";

const DropdownMenuGroup = ({
    ...props
}: Omit<MenuSectionPrimitiveProps<object>, "children"> & {
    children?: React.ReactNode;
}) => <MenuSectionPrimitive data-slot="dropdown-menu-group" {...props} />;

export { DropdownMenuGroup };
