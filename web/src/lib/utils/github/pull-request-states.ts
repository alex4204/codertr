import type { PullRequestState } from "@/lib/types/github";

// How a pull request's state reads on its badge.
const pullRequestStateLabels: Record<PullRequestState, string> = {
    open: "Open",
    closed: "Closed",
    merged: "Merged",
};

export { pullRequestStateLabels };
