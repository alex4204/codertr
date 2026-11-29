"use client";

import { XMarkIcon as XIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import { Tag as TagPrimitive, type TagProps } from "react-aria-components";

import { Button } from "@/components/ui/button/button";

const ComboboxChip = ({
    className,
    children,
    showRemove = true,
    ...props
}: Omit<TagProps, "children"> & {
    showRemove?: boolean;
    children?: React.ReactNode;
}) => (
    <TagPrimitive
        data-slot="combobox-chip"
        className={cn(
            "flex h-[calc(--spacing(5.5))] w-fit items-center justify-center gap-1 rounded-sm bg-muted px-1.5 text-xs font-medium whitespace-nowrap text-foreground has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-0",
            className,
        )}
        {...props}
    >
        {children}
        {showRemove && (
            <Button
                slot="remove"
                variant="ghost"
                size="icon-xs"
                className="-ml-1 opacity-50 hover:opacity-100"
                data-slot="combobox-chip-remove"
            >
                <XIcon className="pointer-events-none" />
            </Button>
        )}
    </TagPrimitive>
);

export { ComboboxChip };
