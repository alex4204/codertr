"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";
import { buttonVariants } from "@/components/ui/button/button-variants";

const QuestionnaireSubmit = ({
    children,
    className,
    size = "default",
    variant = "default",
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Submit> &
    Pick<React.ComponentProps<typeof Button>, "size" | "variant">) => (
    <QuestionnairePrimitive.Submit
        data-slot="questionnaire-submit"
        data-size={size}
        data-variant={variant}
        className={cn(
            buttonVariants({ size, variant }),
            "col-start-3 row-start-1 min-h-11 justify-self-end sm:min-h-0",
            className,
        )}
        {...props}
    >
        {children ?? "Submit"}
    </QuestionnairePrimitive.Submit>
);

export { QuestionnaireSubmit };
