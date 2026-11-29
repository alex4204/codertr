"use client";

import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { ComboboxClear } from "@/components/ui/combobox/combobox-clear";
import { InputGroup } from "@/components/ui/input-group/input-group";
import { InputGroupAddon } from "@/components/ui/input-group/input-group-addon";
import { InputGroupButton } from "@/components/ui/input-group/input-group-button";
import { InputGroupInput } from "@/components/ui/input-group/input-group-input";

const ComboboxInput = ({
    className,
    children,
    disabled = false,
    showTrigger = true,
    showClear = false,
    ...props
}: React.ComponentProps<"input"> & {
    showTrigger?: boolean;
    showClear?: boolean;
}) => (
    <InputGroup className={cn("w-auto", className)}>
        <InputGroupInput disabled={disabled} {...props} />
        <InputGroupAddon align="inline-end">
            {showTrigger && (
                <InputGroupButton
                    size="icon-xs"
                    variant="ghost"
                    data-slot="combobox-trigger"
                    className="group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent [&_svg:not([class*='size-'])]:size-4"
                    isDisabled={disabled}
                >
                    <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
                </InputGroupButton>
            )}
            {showClear && <ComboboxClear isDisabled={disabled} />}
        </InputGroupAddon>
        {children}
    </InputGroup>
);

export { ComboboxInput };
