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
// For a search done elsewhere (on a server), control the search text with
// `inputValue` and `onInputChange`, turn off `isFiltered` once `options` are
// the matches, and say what is happening in `status` under the list.
const SearchableSelectField = ({
    label,
    options,
    searchLabel = "Search",
    emptyText = "No matches.",
    inputValue,
    onInputChange,
    isFiltered = true,
    status,
    ...props
}: Omit<SelectProps<object>, "children" | "className" | "items"> & {
    label: string;
    options: { id: Key; label: string }[];
    searchLabel?: string;
    emptyText?: string;
    inputValue?: string;
    onInputChange?: (value: string) => void;
    isFiltered?: boolean;
    status?: string | null;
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
                <Autocomplete
                    filter={isFiltered ? contains : undefined}
                    inputValue={inputValue}
                    onInputChange={onInputChange}
                >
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
                    {status && (
                        <p
                            role="status"
                            className="border-t px-3 py-2 text-xs text-muted-foreground"
                        >
                            {status}
                        </p>
                    )}
                </Autocomplete>
            </SelectPopover>
        </SelectPrimitive>
    );
};

export { SearchableSelectField };
