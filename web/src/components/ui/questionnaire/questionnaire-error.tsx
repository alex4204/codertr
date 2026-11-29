"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

const QuestionnaireError = ({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Error>) => (
    <QuestionnairePrimitive.Error
        data-slot="questionnaire-error"
        className={cn("text-sm text-destructive", className)}
        {...props}
    />
);

export { QuestionnaireError };
