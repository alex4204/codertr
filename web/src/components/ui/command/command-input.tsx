"use client";

import { MagnifyingGlassIcon as SearchIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import { Input, SearchField, type InputProps } from "react-aria-components";

import { InputGroup } from "@/components/ui/input-group/input-group";
import { InputGroupAddon } from "@/components/ui/input-group/input-group-addon";

const CommandInput = ({ className, ...props }: InputProps) => (
    <SearchField
        autoFocus
        aria-label={props.placeholder || "Search"}
        data-slot="command-input-wrapper"
        className="p-1 pb-0"
    >
        <InputGroup className="h-8! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:pl-2!">
            <Input
                {...props}
                data-slot="command-input"
                className={cn(
                    "w-full text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden",
                    className,
                )}
            />
            <InputGroupAddon>
                <SearchIcon className="size-4 shrink-0 opacity-50" />
            </InputGroupAddon>
        </InputGroup>
    </SearchField>
);

export { CommandInput };
