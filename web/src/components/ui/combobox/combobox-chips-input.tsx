"use client";

import { cn } from "cn";
import * as React from "react";
import {
    ComboBoxStateContext,
    Input as InputPrimitive,
    type InputProps,
} from "react-aria-components";

const ComboboxChipsInput = ({ className, ...props }: InputProps) => {
    const state = React.useContext(ComboBoxStateContext);
    return (
        <InputPrimitive
            data-slot="combobox-chip-input"
            className={cn("min-w-16 flex-1 outline-none", className)}
            onKeyDown={(e) => {
                if (
                    e.key === "Backspace" &&
                    e.currentTarget.value === "" &&
                    Array.isArray(state?.value) &&
                    state.value.length > 0
                ) {
                    e.preventDefault();
                    state.setValue(state.value.slice(0, -1));
                }
            }}
            {...props}
        />
    );
};

export { ComboboxChipsInput };
