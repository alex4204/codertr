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

const pullRequestOptions = (pulls: PullRequestChoice[]) =>
    pulls.map((pull) => ({
        id: pull.html_url,
        label: `#${pull.number} ${pull.title} (${pull.head_ref} → ${pull.base_ref})`,
    }));

export { branchOptions, pullRequestOptions, repositoryOptions };
