"use client";

import { cn } from "cn";
import * as React from "react";
import { Menu, type MenuProps } from "react-aria-components";

const CommandList = <T extends object>({
    className,
    ...props
}: MenuProps<T>) => (
    <Menu
        {...props}
        data-slot="command-list"
        className={cn(
            "no-scrollbar max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto outline-none",
            className,
        )}
    />
);

export { CommandList };
