"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

const QuestionnaireChoices = ({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Choices>) => (
    <QuestionnairePrimitive.Choices
        data-slot="questionnaire-choices"
        className={cn(
            "group/questionnaire-choices grid min-w-0 gap-3",
            className,
        )}
        {...props}
    />
);

export { QuestionnaireChoices };
