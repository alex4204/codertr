"use client";

import * as React from "react";
import { CalendarMonthPicker } from "react-aria-components";

import { Select } from "@/components/ui/select/select";
import { SelectContent } from "@/components/ui/select/select-content";
import { SelectGroup } from "@/components/ui/select/select-group";
import { SelectItem } from "@/components/ui/select/select-item";
import { SelectTrigger } from "@/components/ui/select/select-trigger";
import { SelectValue } from "@/components/ui/select/select-value";

const MonthDropdown = ({ format }: { format?: Intl.DateTimeFormatOptions }) => (
    <CalendarMonthPicker format={format?.month}>
        {(props) => (
            <Select {...props} className="relative">
                <SelectTrigger>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent className="min-w-0">
                    <SelectGroup>
                        {props.items.map((item) => (
                            <SelectItem key={item.id} id={item.id}>
                                {item.formatted}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                </SelectContent>
            </Select>
        )}
    </CalendarMonthPicker>
);

export { MonthDropdown };
