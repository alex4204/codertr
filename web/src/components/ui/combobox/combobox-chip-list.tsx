"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ComboBoxValue as ComboBoxValuePrimitive,
    TagGroup as TagGroupPrimitive,
    TagList as TagListPrimitive,
    type TagListProps,
} from "react-aria-components";

const ComboboxChipList = <T extends object>({
    className,
    ...props
}: Omit<TagListProps<T>, "className" | "items"> & {
    className?: string;
}) => (
    <ComboBoxValuePrimitive<T> className="contents">
        {({ selectedItems, state }) => (
            <TagGroupPrimitive
                data-slot="combobox-chip-list"
                className={cn("contents", className)}
                onRemove={(keys) => {
                    if (Array.isArray(state.value)) {
                        state.setValue(state.value.filter((k) => !keys.has(k)));
                    }
                }}
            >
                <TagListPrimitive
                    className="contents"
                    items={selectedItems.filter((item) => item != null)}
                    {...props}
                />
            </TagGroupPrimitive>
        )}
    </ComboBoxValuePrimitive>
);

export { ComboboxChipList };
