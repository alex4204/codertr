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
// compared with, so the two can never be the same. The chosen one stays
// listed even when a search didn't find it, so the dropdown can show it.
const headBranchOptions = (
    names: string[],
    defaultBranch: string,
    base: string,
    head: string | null,
) =>
    branchOptions([
        ...(head && !names.includes(head) ? [head] : []),
        ...names.filter((name) => name !== defaultBranch && name !== base),
    ]);

// The branches to compare with: the default branch first, always there even
// when the listing is cut short, then any other but the one being reviewed.
// The chosen one stays listed even when a search didn't find it.
const baseBranchOptions = (
    names: string[],
    defaultBranch: string,
    head: string | null,
    base: string,
) => [
    { id: defaultBranch, label: `${defaultBranch} (default)` },
    ...branchOptions([
        ...(base !== defaultBranch && !names.includes(base) ? [base] : []),
        ...names.filter((name) => name !== defaultBranch && name !== head),
    ]),
];

const pullRequestLabel = (pull: PullRequestChoice) =>
    `#${pull.number} ${pull.title} (${pull.head_ref} → ${pull.base_ref})`;

// Pull requests to choose from, keeping the chosen one listed even when a
// search didn't find it, so the dropdown can show it.
const pullRequestChoices = (
    pulls: PullRequestChoice[],
    selected: PullRequestChoice | null,
) =>
    selected && !pulls.some((pull) => pull.html_url === selected.html_url)
        ? [selected, ...pulls]
        : pulls;

const pullRequestOptions = (pulls: PullRequestChoice[]) =>
    pulls.map((pull) => ({ id: pull.html_url, label: pullRequestLabel(pull) }));

export {
    baseBranchOptions,
    headBranchOptions,
    pullRequestChoices,
    pullRequestLabel,
    pullRequestOptions,
    repositoryOptions,
};
