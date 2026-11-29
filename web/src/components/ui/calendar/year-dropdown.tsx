"use client";

import * as React from "react";
import { CalendarYearPicker } from "react-aria-components";

import { Select } from "@/components/ui/select/select";
import { SelectContent } from "@/components/ui/select/select-content";
import { SelectItem } from "@/components/ui/select/select-item";
import { SelectTrigger } from "@/components/ui/select/select-trigger";
import { SelectValue } from "@/components/ui/select/select-value";

const YearDropdown = ({ format }: { format?: Intl.DateTimeFormatOptions }) => (
    <CalendarYearPicker format={format}>
        {(props) => (
            <Select {...props} className="relative">
                <SelectTrigger>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent className="min-w-0">
                    {props.items.map((item) => (
                        <SelectItem key={item.id} id={item.id}>
                            {item.formatted}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        )}
    </CalendarYearPicker>
);

export { YearDropdown };
