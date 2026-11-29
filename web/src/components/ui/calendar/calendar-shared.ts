"use client";

import { cva } from "class-variance-authority";

const cellVariants = cva(
    "group/day relative mt-2 aspect-square h-full w-full cursor-default rounded-(--cell-radius) p-0 text-center select-none [&:is(:last-child>[data-selected=true])>div]:rounded-r-(--cell-radius)",
    {
        variants: {
            showWeekNumber: {
                false: "[&:is(:first-child>[data-selected=true])>div]:rounded-l-(--cell-radius)",
                true: "[&:is(:nth-child(2)>[data-selected=true])>div]:rounded-l-(--cell-radius)",
            },
            isToday: {
                true: "rounded-(--cell-radius) bg-muted text-foreground data-[selected=true]:rounded-none",
            },
            isSelectionStart: {
                true: "relative isolate z-0 rounded-l-(--cell-radius) bg-muted after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-muted",
            },
            isSelectionEnd: {
                true: "relative isolate z-0 rounded-r-(--cell-radius) bg-muted after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-muted",
            },
            isUnavailable: {
                true: "text-muted-foreground opacity-50 [&>div]:line-through",
            },
            isDisabled: {
                true: "text-muted-foreground opacity-50",
            },
            isOutsideMonth: {
                true: "text-muted-foreground aria-selected:text-muted-foreground",
            },
        },
    },
);

export { cellVariants };
