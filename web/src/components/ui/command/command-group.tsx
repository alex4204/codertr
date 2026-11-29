"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Collection,
    Header,
    MenuSection,
    type MenuSectionProps,
} from "react-aria-components";

const CommandGroup = <T extends object>({
    className,
    children,
    items,
    heading,
    ...props
}: MenuSectionProps<T> & {
    heading?: string;
}) => (
    <MenuSection
        data-slot="command-group"
        className={cn(
            "overflow-hidden p-1 text-foreground **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-muted-foreground",
            className,
        )}
        {...props}
    >
        {heading && <Header cmdk-group-heading="">{heading}</Header>}
        <Collection items={items}>{children}</Collection>
    </MenuSection>
);

export { CommandGroup };
