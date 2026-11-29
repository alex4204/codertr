"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";
import { buttonVariants } from "@/components/ui/button/button-variants";

const QuestionnairePrevious = ({
    children,
    className,
    size = "default",
    variant = "outline",
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Previous> &
    Pick<React.ComponentProps<typeof Button>, "size" | "variant">) => (
    <QuestionnairePrimitive.Previous
        data-slot="questionnaire-previous"
        data-size={size}
        data-variant={variant}
        className={cn(
            buttonVariants({ size, variant }),
            "col-start-1 row-start-1 min-h-11 justify-self-start sm:min-h-0",
            className,
        )}
        {...props}
    >
        {children ?? "Previous"}
    </QuestionnairePrimitive.Previous>
);

export { QuestionnairePrevious };
