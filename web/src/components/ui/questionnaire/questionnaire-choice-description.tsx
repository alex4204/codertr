"use client";

import { cn } from "cn";
import * as React from "react";

const QuestionnaireChoiceDescription = ({
    className,
    ...props
}: React.ComponentProps<"span">) => (
    <span
        data-slot="questionnaire-choice-description"
        className={cn("text-muted-foreground", className)}
        {...props}
    />
);

export { QuestionnaireChoiceDescription };
