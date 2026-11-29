"use client";

import * as React from "react";
import {
    Select as SelectPrimitive,
    type SelectProps,
} from "react-aria-components";

import { FieldLabel } from "@/components/ui/field/field-label";
import { SelectContent } from "@/components/ui/select/select-content";
import { SelectTrigger } from "@/components/ui/select/select-trigger";
import { SelectValue } from "@/components/ui/select/select-value";

// A labelled select that lines up with the other form controls: full width,
// with the same label-to-control spacing as `Field`. Pass the `SelectItem`s as
// children.
const SelectField = <T extends object>({
    label,
    children,
    ...props
}: Omit<SelectProps<T>, "children" | "className"> & {
    label: string;
    children?: React.ReactNode;
}) => (
    <SelectPrimitive
        data-slot="select"
        {...props}
        className="flex w-full flex-col gap-3"
    >
        <FieldLabel>{label}</FieldLabel>
        <SelectTrigger>
            <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
    </SelectPrimitive>
);

export { SelectField };
