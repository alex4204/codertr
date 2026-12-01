import "server-only";

import type {
    BranchList,
    PullRequestList,
    RepositoryList,
    ResolvedLink,
} from "@/lib/types/github";
import { apiFetch } from "@/services/api/api";

// What the signed-in user can review, read with their GitHub App token by
// FastAPI, for the new-review form. Never cached: the user can change the
// app's repositories on GitHub at any time.

const repoPath = (owner: string, repo: string) =>
    `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

// A search, when there is one. Without it FastAPI returns the first 100.
const searchQuery = (query: string) =>
    query.trim() ? new URLSearchParams({ query: query.trim() }) : undefined;

// Repositories in the user's app installations, most recently pushed first.
const listRepositories = () =>
    apiFetch<RepositoryList>("/github/repos", { cache: "no-store" });

// The first 100 branches, or with a query the 100 best matches among all.
const listBranches = (owner: string, repo: string, query = "") =>
    apiFetch<BranchList>(`${repoPath(owner, repo)}/branches`, {
        query: searchQuery(query),
        cache: "no-store",
    });

// The 100 most recently updated open pull requests, or with a query the 100
// best matches among all of them.
const listPullRequests = (owner: string, repo: string, query = "") =>
    apiFetch<PullRequestList>(`${repoPath(owner, repo)}/pulls`, {
        query: searchQuery(query),
        cache: "no-store",
    });

// A pasted repository or pull request link, parsed and checked by FastAPI.
const resolveLink = (url: string) =>
    apiFetch<ResolvedLink>("/github/resolve", {
        query: new URLSearchParams({ url }),
        cache: "no-store",
    });

export { listBranches, listPullRequests, listRepositories, resolveLink };
