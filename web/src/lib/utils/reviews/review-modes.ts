import type { ReviewMode } from "@/lib/types/reviews";

// What each kind of review is called and what it covers, for the new-review
// form and the review list.
const reviewModes = {
    repo: {
        label: "Whole repo",
        description:
            "Ask about the codebase on its default branch: how it fits together and where things live.",
    },
    branch: {
        label: "Branch",
        description:
            "Review what a branch changes compared with another branch, the default one unless you choose.",
    },
    pull_request: {
        label: "Pull request",
        description:
            "Review a pull request's changes with the code around them, including pull requests from forks.",
    },
} satisfies Record<ReviewMode, { label: string; description: string }>;

export { reviewModes };
