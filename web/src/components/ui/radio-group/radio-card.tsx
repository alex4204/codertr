"use client";

import { cn } from "cn";
import * as React from "react";
import {
    composeRenderProps,
    Radio as RadioPrimitive,
    type RadioProps,
} from "react-aria-components";

// A radio option drawn as a bordered card with a title and an optional
// description, for a choice that should stand out in a form. Use inside
// RadioGroup; the whole card is the click target and the selected card is
// outlined in the primary colour.
const RadioCard = ({
    className,
    title,
    description,
    ...props
}: Omit<RadioProps, "children"> & {
    title: React.ReactNode;
    description?: React.ReactNode;
}) => (
    <RadioPrimitive
        data-slot="radio-card"
        className={composeRenderProps(className, (className) =>
            cn(
                "group/radio-card flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 text-sm transition-colors outline-none hover:bg-muted/50 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/5 data-disabled:cursor-not-allowed data-disabled:opacity-50",
                className,
            ),
        )}
        {...props}
    >
        <span
            aria-hidden="true"
            className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-input group-data-selected/radio-card:border-primary group-data-selected/radio-card:bg-primary"
        >
            <span className="hidden size-1.5 rounded-full bg-primary-foreground group-data-selected/radio-card:block" />
        </span>
        <span className="grid gap-1">
            <span className="font-medium">{title}</span>
            {description && (
                <span className="text-muted-foreground">{description}</span>
            )}
        </span>
    </RadioPrimitive>
);

export { RadioCard };
