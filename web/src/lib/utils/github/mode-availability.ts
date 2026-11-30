import type { BranchList, PullRequestList } from "@/lib/types/github";

// Why a review type can't be used on the picked repository, shown in place
// of its fields. Only the branch and pull request types depend on what the
// repository has.
const unavailableModeMessages = {
    branch: "This repository only has its default branch, so there's no other branch to review. Review the whole repository instead, or push a branch first.",
    pull_request:
        "This repository has no open pull requests. Open one on GitHub, or review a branch instead.",
};

// A branch review needs a branch besides the default one.
const onlyDefaultBranch = (listing: BranchList, defaultBranch: string) =>
    listing.branches.every(({ name }) => name === defaultBranch);

// A pull request review needs an open pull request.
const noOpenPullRequests = (listing: PullRequestList) =>
    listing.pull_requests.length === 0;

export { noOpenPullRequests, onlyDefaultBranch, unavailableModeMessages };
