"use client";

import * as React from "react";
import {
    Autocomplete,
    Select as SelectPrimitive,
    useFilter,
    type Key,
    type SelectProps,
} from "react-aria-components";

import { FieldLabel } from "@/components/ui/field/field-label";
import { SelectEmpty } from "@/components/ui/select/select-empty";
import { SelectInput } from "@/components/ui/select/select-input";
import { SelectItem } from "@/components/ui/select/select-item";
import { SelectList } from "@/components/ui/select/select-list";
import { SelectPopover } from "@/components/ui/select/select-popover";
import { SelectTrigger } from "@/components/ui/select/select-trigger";
import { SelectValue } from "@/components/ui/select/select-value";

// A labelled select whose popover starts with a search box that filters its
// options as you type, for long lists. Lines up with the other form controls
// like SelectField. With `name` it submits the chosen option's id in a form.
const SearchableSelectField = ({
    label,
    options,
    searchLabel = "Search",
    emptyText = "No matches.",
    ...props
}: Omit<SelectProps<object>, "children" | "className" | "items"> & {
    label: string;
    options: { id: Key; label: string }[];
    searchLabel?: string;
    emptyText?: string;
}) => {
    const { contains } = useFilter({ sensitivity: "base" });

    return (
        <SelectPrimitive
            data-slot="select"
            {...props}
            className="flex w-full flex-col gap-3"
        >
            <FieldLabel>{label}</FieldLabel>
            <SelectTrigger>
                <SelectValue />
            </SelectTrigger>
            <SelectPopover className="flex max-h-80 flex-col">
                <Autocomplete filter={contains}>
                    <SelectInput aria-label={searchLabel} />
                    <SelectList
                        items={options}
                        className="min-h-0 flex-1 p-1"
                        renderEmptyState={() => (
                            <SelectEmpty className="flex">
                                {emptyText}
                            </SelectEmpty>
                        )}
                    >
                        {(option) => (
                            <SelectItem id={option.id} textValue={option.label}>
                                {option.label}
                            </SelectItem>
                        )}
                    </SelectList>
                </Autocomplete>
            </SelectPopover>
        </SelectPrimitive>
    );
};

export { SearchableSelectField };
