"use client";

import type { ComponentProps } from "react";

import { ReviewSubmitButton } from "@/components/reviews/review-submit-button";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";

// The submit button, also disabled when the chosen review type can't be used
// on the picked repository. Suspends while that is checked.
const AvailableSubmitButton = ({
    mode,
    repository,
    choices,
    ...button
}: ComponentProps<typeof ReviewSubmitButton> & {
    mode: ReviewMode;
    repository: RepositoryChoice | undefined;
    choices: GithubChoices;
}) => {
    const unavailable = useUnavailableMode(mode, repository, choices);

    return (
        <ReviewSubmitButton
            {...button}
            isDisabled={button.isDisabled || unavailable !== null}
        />
    );
};

export { AvailableSubmitButton };
