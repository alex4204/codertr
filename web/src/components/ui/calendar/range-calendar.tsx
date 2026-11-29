"use client";

import { cn } from "cn";
import * as React from "react";
import {
    RangeCalendar as AriaRangeCalendar,
    type CalendarCellRenderProps,
    type DateValue,
    type RangeCalendarProps,
} from "react-aria-components";

import { Button } from "@/components/ui/button/button";
import { CalendarInner } from "@/components/ui/calendar/calendar-inner";

const RangeCalendar = <T extends DateValue>(
    props: RangeCalendarProps<T> & {
        buttonVariant?: React.ComponentProps<typeof Button>["variant"];
        captionLayout?: "label" | "dropdown";
        headerFormat?: Intl.DateTimeFormatOptions;
        numberOfMonths?: number;
        showWeekNumber?: boolean;
        renderCell?: (
            renderProps: CalendarCellRenderProps & {
                defaultChildren: React.ReactNode;
            },
        ) => React.ReactNode;
    },
) => (
    <AriaRangeCalendar
        {...props}
        data-slot="calendar"
        visibleDuration={{ months: props.numberOfMonths || 1 }}
        className={cn(
            "group/calendar w-fit bg-background p-3 [--cell-radius:var(--radius-md)] [--cell-size:--spacing(8)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
            props.className,
        )}
    >
        <CalendarInner {...props} isRange />
    </AriaRangeCalendar>
);

export { RangeCalendar };
