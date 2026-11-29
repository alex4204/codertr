"use client";

import { XMarkIcon as XIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import { ComboBoxStateContext } from "react-aria-components";

import { InputGroupButton } from "@/components/ui/input-group/input-group-button";

const ComboboxClear = ({
    className,
    ...props
}: React.ComponentProps<typeof InputGroupButton>) => {
    const state = React.useContext(ComboBoxStateContext);
    if (state?.inputValue === "") {
        return null;
    }
    return (
        <InputGroupButton
            data-slot="combobox-clear"
            variant="ghost"
            size="icon-xs"
            aria-label="Clear"
            className={cn(className)}
            onPress={() => {
                state?.setValue(null);
            }}
            slot={null}
            {...props}
        >
            <XIcon className="pointer-events-none" />
        </InputGroupButton>
    );
};

export { ComboboxClear };
