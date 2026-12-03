"use client";

import { cn } from "cn";
import type { ComponentProps } from "react";
import { Button as ButtonPrimitive } from "react-aria-components";

// A full-width, left-aligned row in a list of choices, such as a file tree:
// highlighted on hover and, with `isActive`, marked as the current one.
const ListButton = ({
    className,
    isActive = false,
    ...props
}: Omit<ComponentProps<typeof ButtonPrimitive>, "className"> & {
    className?: string;
    isActive?: boolean;
}) => (
    <ButtonPrimitive
        data-slot="list-button"
        data-active={isActive || undefined}
        aria-current={isActive || undefined}
        className={cn(
            "flex w-full cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-start text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-active:bg-muted data-active:font-medium [&_svg]:shrink-0",
            className,
        )}
        {...props}
    />
);

export { ListButton };
