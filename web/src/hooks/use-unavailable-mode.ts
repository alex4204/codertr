import { use } from "react";

import type {
    GithubChoices,
    PullRequestChoice,
    RepositoryChoice,
} from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";
import {
    noOpenPullRequests,
    onlyDefaultBranch,
    unavailableModeMessages,
} from "@/lib/utils/github/mode-availability";

// Why `mode` can't review the chosen repository, or null when it can, when
// nothing is chosen yet, or when a pasted link already named the pull
// request (`pullRequest`).
// Suspends while the repository's branches or pull requests load. A failed
// listing doesn't block: its fields show the error instead.
const useUnavailableMode = (
    mode: ReviewMode,
    repository: RepositoryChoice | undefined,
    choices: GithubChoices,
    pullRequest: PullRequestChoice | null = null,
): string | null => {
    if (!repository || mode === "repo" || pullRequest) return null;
    if (mode === "branch") {
        const listing = use(choices.branches(repository.full_name));
        return listing.success &&
            onlyDefaultBranch(listing.data, repository.default_branch)
            ? unavailableModeMessages.branch
            : null;
    }
    const listing = use(choices.pulls(repository.full_name));
    return listing.success && noOpenPullRequests(listing.data)
        ? unavailableModeMessages.pull_request
        : null;
};

export { useUnavailableMode };
