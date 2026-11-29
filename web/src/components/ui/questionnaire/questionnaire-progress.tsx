"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

const QuestionnaireProgress = ({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Progress>) => (
    <QuestionnairePrimitive.Progress
        data-slot="questionnaire-progress"
        className={cn(
            "min-h-[1lh] w-fit min-w-[14ch] text-xs font-medium text-muted-foreground tabular-nums",
            className,
        )}
        {...props}
    />
);

export { QuestionnaireProgress };
