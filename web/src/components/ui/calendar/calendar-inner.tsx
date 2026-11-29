"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";
import {
    CalendarGridHeader as AriaCalendarGridHeader,
    CalendarCell,
    CalendarGrid,
    CalendarGridBody,
    CalendarHeaderCell,
    CalendarHeading,
    type CalendarCellRenderProps,
} from "react-aria-components";

import { Button } from "@/components/ui/button/button";
import { buttonVariants } from "@/components/ui/button/button-variants";
import { cellVariants } from "@/components/ui/calendar/calendar-shared";
import { MonthDropdown } from "@/components/ui/calendar/month-dropdown";
import { YearDropdown } from "@/components/ui/calendar/year-dropdown";

const CalendarInner = ({
    captionLayout = "label",
    buttonVariant = "ghost",
    numberOfMonths = 1,
    showWeekNumber = false,
    headerFormat,
    renderCell,
    isRange,
}: {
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
    isRange?: boolean;
}) => (
    <div className="relative flex flex-col gap-4 md:flex-row">
        <header className="absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1">
            <Button
                variant={buttonVariant}
                slot="previous"
                className="size-(--cell-size) p-0 select-none aria-disabled:opacity-50"
            >
                <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
                variant={buttonVariant}
                slot="next"
                className="size-(--cell-size) p-0 select-none aria-disabled:opacity-50"
            >
                <ChevronRightIcon className="size-4" />
            </Button>
        </header>
        {Array.from({ length: numberOfMonths }, (_, i) => (
            <div key={i} className="flex w-full flex-col gap-4">
                <div className="flex h-(--cell-size) w-full items-center justify-center gap-1 px-(--cell-size)">
                    {captionLayout === "dropdown" ? (
                        <>
                            <MonthDropdown format={headerFormat} />
                            <YearDropdown format={headerFormat} />
                        </>
                    ) : (
                        <CalendarHeading
                            offset={{ months: i }}
                            format={headerFormat}
                            className="text-sm font-medium select-none"
                        />
                    )}
                </div>
                <CalendarGrid
                    className="w-full border-collapse"
                    offset={{ months: i }}
                >
                    <AriaCalendarGridHeader>
                        {(day) => (
                            <CalendarHeaderCell className="rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none">
                                {day}
                            </CalendarHeaderCell>
                        )}
                    </AriaCalendarGridHeader>
                    <CalendarGridBody>
                        {(date) => (
                            <CalendarCell
                                date={date}
                                className={(renderProps) =>
                                    cellVariants({
                                        ...renderProps,
                                        showWeekNumber,
                                    })
                                }
                            >
                                {(renderProps) => (
                                    <div
                                        data-selected-single={
                                            renderProps.isSelected && !isRange
                                        }
                                        data-range-start={
                                            renderProps.isSelectionStart &&
                                            isRange
                                        }
                                        data-range-end={
                                            renderProps.isSelectionEnd &&
                                            isRange
                                        }
                                        data-range-middle={
                                            renderProps.isSelected &&
                                            !renderProps.isSelectionStart &&
                                            !renderProps.isSelectionEnd &&
                                            isRange
                                        }
                                        className={cn(
                                            buttonVariants({
                                                variant: "ghost",
                                                size: "icon",
                                            }),
                                            "relative isolate z-10 flex aspect-square h-full w-full min-w-(--cell-size) flex-col gap-1 border-0 leading-none font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring/50 data-[range-end=true]:rounded-(--cell-radius) data-[range-end=true]:rounded-r-(--cell-radius) data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-muted data-[range-middle=true]:text-foreground data-[range-start=true]:rounded-(--cell-radius) data-[range-start=true]:rounded-l-(--cell-radius) data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground dark:hover:text-foreground [&>span]:text-xs [&>span]:opacity-70",
                                        )}
                                    >
                                        {renderCell
                                            ? renderCell(renderProps)
                                            : renderProps.defaultChildren}
                                    </div>
                                )}
                            </CalendarCell>
                        )}
                    </CalendarGridBody>
                </CalendarGrid>
            </div>
        ))}
    </div>
);

export { CalendarInner };
