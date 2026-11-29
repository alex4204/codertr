"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

const QuestionnaireDescription = ({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Description>) => (
    <QuestionnairePrimitive.Description
        data-slot="questionnaire-description"
        className={cn("text-sm text-pretty text-muted-foreground", className)}
        {...props}
    />
);

export { QuestionnaireDescription };
