"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

const QuestionnaireTitle = ({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Title>) => (
    <QuestionnairePrimitive.Title
        data-slot="questionnaire-title"
        className={cn(
            "font-heading text-base font-semibold text-pretty [&:not(:has(~[data-slot=questionnaire-description]))]:mb-5",
            className,
        )}
        {...props}
    />
);

export { QuestionnaireTitle };
