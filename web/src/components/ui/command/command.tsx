"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Autocomplete,
    useFilter,
    type AutocompleteProps,
} from "react-aria-components";

const Command = ({
    className,
    dir,
    style,
    ...props
}: Omit<AutocompleteProps, "className" | "style"> & {
    className?: string;
    dir?: React.HTMLAttributes<HTMLDivElement>["dir"];
    style?: React.CSSProperties;
}) => {
    const { contains } = useFilter({ sensitivity: "base" });
    return (
        <div
            data-slot="command"
            dir={dir}
            className={cn(
                "flex size-full flex-col overflow-hidden rounded-xl! bg-popover p-1 text-popover-foreground",
                className,
            )}
            style={style}
        >
            <Autocomplete {...props} filter={props.filter || contains}>
                {props.children}
            </Autocomplete>
        </div>
    );
};

export { Command };
