"use client";

import { cn } from "cn";

import { Label } from "@/components/ui/label";

const FieldLabel = ({
    className,
    ...props
}: React.ComponentProps<typeof Label>) => (
    <Label
        data-slot="field-label"
        className={cn(
            "group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50 has-data-checked:border-primary/30 has-data-checked:bg-primary/5 has-data-selected:border-primary/30 has-data-selected:bg-primary/5 has-[>[data-slot=field]]:rounded-md has-[>[data-slot=field]]:border has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled]]:hover:bg-muted/50 has-[>[data-slot=field]]:has-[:focus-visible]:border-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-3 has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring/50 *:data-[slot=field]:p-3 dark:has-data-checked:border-primary/20 dark:has-data-checked:bg-primary/10 dark:has-data-selected:border-primary/20 dark:has-data-selected:bg-primary/10",
            "has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col",
            className,
        )}
        {...props}
    />
);

export { FieldLabel };
