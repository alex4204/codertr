"use client";

import { CheckCircleIcon } from "@heroicons/react/24/outline";

import { LinkedPullRequest } from "@/components/reviews/linked-pull-request";
import { RepositoryTargetFields } from "@/components/reviews/repository-target-fields";
import { FieldError } from "@/components/ui/field/field-error";
import { useResolvedLink } from "@/hooks/use-resolved-link";
import type { GithubChoices } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";

// What a pasted link points at, once FastAPI has checked it: why it can't be
// used, or the repository it found and then the same fields as a picked
// repository. A pull request link in a pull request review is that pull
// request; otherwise the link's repository is used. Suspends while checking.
const LinkedTarget = ({
    mode,
    url,
    choices,
}: {
    mode: ReviewMode;
    url: string;
    choices: GithubChoices;
}) => {
    const link = useResolvedLink(url, choices);
    if (!link) return null;
    if (!link.success)
        return (
            <FieldError id="github_link-check">{link.error.message}</FieldError>
        );
    const { repository, pull_request: pullRequest } = link.data;

    return (
        <>
            <p
                id="github_link-check"
                className="flex items-center gap-1.5 text-sm text-muted-foreground"
            >
                <CheckCircleIcon
                    aria-hidden="true"
                    className="size-4 text-emerald-600 dark:text-emerald-400"
                />
                Found {repository.full_name}
            </p>
            {mode === "pull_request" && pullRequest ? (
                <LinkedPullRequest
                    pullRequest={pullRequest}
                    repository={repository}
                />
            ) : (
                <RepositoryTargetFields
                    mode={mode}
                    repository={repository}
                    choices={choices}
                />
            )}
        </>
    );
};

export { LinkedTarget };
