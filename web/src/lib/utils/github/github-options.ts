import type { PullRequestChoice, RepositoryChoice } from "@/lib/types/github";

// The picker's options: each one's id is what the form submits or the
// picker keeps, and its label is what the dropdown shows and searches.

const repositoryOptions = (repos: RepositoryChoice[]) =>
    repos.map((repo) => ({
        id: repo.full_name,
        label: repo.private ? `${repo.full_name} (private)` : repo.full_name,
    }));

const branchOptions = (names: string[]) =>
    names.map((name) => ({ id: name, label: name }));

// The branches to review: any but the default branch and the one being
// compared with, so the two can never be the same.
const headBranchOptions = (
    names: string[],
    defaultBranch: string,
    base: string,
) =>
    branchOptions(
        names.filter((name) => name !== defaultBranch && name !== base),
    );

// The branches to compare with: the default branch first, always there even
// when the listing is cut short, then any other but the one being reviewed.
const baseBranchOptions = (
    names: string[],
    defaultBranch: string,
    head: string | null,
) => [
    { id: defaultBranch, label: `${defaultBranch} (the default branch)` },
    ...branchOptions(
        names.filter((name) => name !== defaultBranch && name !== head),
    ),
];

const pullRequestOptions = (pulls: PullRequestChoice[]) =>
    pulls.map((pull) => ({
        id: pull.html_url,
        label: `#${pull.number} ${pull.title} (${pull.head_ref} → ${pull.base_ref})`,
    }));

export {
    baseBranchOptions,
    headBranchOptions,
    pullRequestOptions,
    repositoryOptions,
};
