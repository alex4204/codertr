"use client";

import { CheckCircleIcon } from "@heroicons/react/24/outline";

import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { RepositoryTargetFields } from "@/components/reviews/repository-target-fields";
import { Badge } from "@/components/ui/badge/badge";
import { FieldError } from "@/components/ui/field/field-error";
import { useResolvedLink } from "@/hooks/use-resolved-link";
import type { GithubChoices } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";
import { pullRequestLabel } from "@/lib/utils/github/github-options";
import { pullRequestStateLabels } from "@/lib/utils/github/pull-request-states";

// What a pasted link points at, once FastAPI has checked it: why it can't be
// used, or the repository it found and then the same fields as a picked
// repository. A pull request link in a pull request review is that pull
// request, submitted as its URL and labelled when closed or merged (it can
// still be reviewed); otherwise the link's repository is used. Suspends
// while checking.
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
                <>
                    <input
                        type="hidden"
                        name="pull_request_url"
                        value={pullRequest.html_url}
                    />
                    <div className="flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm">
                        <span className="min-w-0">
                            {pullRequestLabel(pullRequest)}
                        </span>
                        {pullRequest.state !== "open" && (
                            <Badge variant="secondary">
                                {pullRequestStateLabels[pullRequest.state]}
                            </Badge>
                        )}
                    </div>
                    {repository.private && <PrivateCodeNotice storesChanges />}
                </>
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
