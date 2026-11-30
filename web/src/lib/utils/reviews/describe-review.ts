import type { Review, ReviewState } from "@/lib/types/reviews";

// How a review's state reads in the list and on its page.
const reviewStateLabels = {
    ready: "Not started",
    connecting: "Connecting",
    active: "In progress",
    completed: "Completed",
    interrupted: "Interrupted",
    failed: "Failed",
} satisfies Record<ReviewState, string>;

// A review whose call is over: its results won't change any more.
const finalStates = new Set<ReviewState>([
    "completed",
    "interrupted",
    "failed",
]);
const isFinalState = (state: ReviewState) => finalStates.has(state);

// GitHub's usual seven-character short commit.
const shortSha = (sha: string) => sha.slice(0, 7);

// One line that says what was reviewed: the pull request number, or the
// pinned commit for a repo or branch review.
const describeTarget = ({ target }: Review) =>
    target.mode === "pull_request" && target.pull_request_number
        ? `Pull request #${target.pull_request_number}`
        : target.mode === "branch"
          ? `Branch at ${shortSha(target.head.commit_sha)}`
          : `Whole repo at ${shortSha(target.head.commit_sha)}`;

const reviewDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
});

const formatReviewDate = (iso: string) => reviewDate.format(new Date(iso));

export {
    reviewStateLabels,
    shortSha,
    describeTarget,
    formatReviewDate,
    isFinalState,
};
