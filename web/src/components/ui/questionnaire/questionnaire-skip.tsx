"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";
import { buttonVariants } from "@/components/ui/button/button-variants";

const QuestionnaireSkip = ({
    children,
    className,
    size = "default",
    variant = "outline",
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Skip> &
    Pick<React.ComponentProps<typeof Button>, "size" | "variant">) => (
    <QuestionnairePrimitive.Skip
        data-slot="questionnaire-skip"
        data-size={size}
        data-variant={variant}
        className={cn(
            buttonVariants({ size, variant }),
            "col-start-2 row-start-1 min-h-11 justify-self-end sm:min-h-0",
            className,
        )}
        {...props}
    >
        {children ?? "Skip"}
    </QuestionnairePrimitive.Skip>
);

export { QuestionnaireSkip };
