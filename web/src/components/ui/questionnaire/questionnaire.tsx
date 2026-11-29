"use client";

import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { cn } from "cn";
import * as React from "react";

const Questionnaire = ({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Root>) => (
    <QuestionnairePrimitive.Root
        data-slot="questionnaire"
        className={cn("flex w-full min-w-0 flex-col gap-6", className)}
        {...props}
    />
);

export { Questionnaire };
