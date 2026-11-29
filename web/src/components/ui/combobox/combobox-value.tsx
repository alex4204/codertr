"use client";
import * as React from "react";
import {
    ComboBoxValue as ComboBoxValuePrimitive,
    type ComboBoxValueProps,
} from "react-aria-components";

const ComboboxValue = <T,>({ ...props }: ComboBoxValueProps<T>) => (
    <ComboBoxValuePrimitive data-slot="combobox-value" {...props} />
);
export { ComboboxValue };
