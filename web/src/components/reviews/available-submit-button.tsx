"use client";

import type { ComponentProps } from "react";

import { ReviewSubmitButton } from "@/components/reviews/review-submit-button";
import { useResolvedLink } from "@/hooks/use-resolved-link";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type {
    GithubChoices,
    RepositoryChoice,
    TargetSource,
} from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";

// The submit button, also disabled until there is a repository to review:
// the picked one, or the one a pasted link resolved to. It stays disabled
// when the review type can't be used on it. Suspends while that is checked.
const AvailableSubmitButton = ({
    mode,
    source,
    repository: picked,
    checkedUrl,
    choices,
    ...button
}: ComponentProps<typeof ReviewSubmitButton> & {
    mode: ReviewMode;
    source: TargetSource;
    repository: RepositoryChoice | undefined;
    checkedUrl: string;
    choices: GithubChoices;
}) => {
    const link = useResolvedLink(
        source === "public" ? checkedUrl : "",
        choices,
    );
    const linked = link?.success ? link.data : null;
    const repository = source === "mine" ? picked : linked?.repository;
    const unavailable = useUnavailableMode(
        mode,
        repository,
        choices,
        mode === "pull_request" ? (linked?.pull_request ?? null) : null,
    );

    return (
        <ReviewSubmitButton
            {...button}
            isDisabled={
                button.isDisabled || !repository || unavailable !== null
            }
        />
    );
};

export { AvailableSubmitButton };
