"use client";

import { MagnifyingGlassIcon as SearchIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import { SearchField, type SearchFieldProps } from "react-aria-components";

import { InputGroup } from "@/components/ui/input-group/input-group";
import { InputGroupAddon } from "@/components/ui/input-group/input-group-addon";
import { InputGroupInput } from "@/components/ui/input-group/input-group-input";

const SelectInput = ({ className, ...props }: SearchFieldProps) => (
    <SearchField
        {...props}
        autoFocus
        data-slot="select-input-wrapper"
        className={cn("p-1 pb-0", className)}
    >
        <InputGroup>
            <InputGroupInput
                data-slot="select-input"
                className="[&::-webkit-search-cancel-button]:hidden"
            />
            <InputGroupAddon>
                <SearchIcon className="size-4 shrink-0 opacity-50" />
            </InputGroupAddon>
        </InputGroup>
    </SearchField>
);

export { SelectInput };
