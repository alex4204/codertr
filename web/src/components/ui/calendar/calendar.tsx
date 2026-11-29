"use client";

import { cn } from "cn";
import * as React from "react";
import {
    Calendar as AriaCalendar,
    type CalendarCellRenderProps,
    type CalendarProps,
    type DateValue,
} from "react-aria-components";

import { Button } from "@/components/ui/button/button";
import { CalendarInner } from "@/components/ui/calendar/calendar-inner";

const Calendar = <
    T extends DateValue,
    M extends "single" | "multiple" = "single",
>(
    props: Omit<CalendarProps<T, M>, "visibleDuration"> & {
        buttonVariant?: React.ComponentProps<typeof Button>["variant"];
        captionLayout?: "label" | "dropdown";
        numberOfMonths?: number;
        showWeekNumber?: boolean;
        headerFormat?: Intl.DateTimeFormatOptions;
        renderCell?: (
            renderProps: CalendarCellRenderProps & {
                defaultChildren: React.ReactNode;
            },
        ) => React.ReactNode;
    },
) => (
    <AriaCalendar
        {...props}
        data-slot="calendar"
        visibleDuration={{ months: props.numberOfMonths || 1 }}
        className={cn(
            "group/calendar w-fit bg-background p-3 [--cell-radius:var(--radius-md)] [--cell-size:--spacing(8)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
            props.className,
        )}
    >
        <CalendarInner {...props} />
    </AriaCalendar>
);

export { Calendar };
