import "server-only";

import type {
    BranchList,
    PullRequestList,
    RepositoryList,
} from "@/lib/types/github";
import { apiFetch } from "@/services/api/api";

// What the signed-in user can review, read with their GitHub App token by
// FastAPI, for the new-review form's dropdowns. Never cached: the user can
// change the app's repositories on GitHub at any time.

const repoPath = (owner: string, repo: string) =>
    `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

// Repositories in the user's app installations, most recently pushed first.
const listRepositories = () =>
    apiFetch<RepositoryList>("/github/repos", { cache: "no-store" });

const listBranches = (owner: string, repo: string) =>
    apiFetch<BranchList>(`${repoPath(owner, repo)}/branches`, {
        cache: "no-store",
    });

// Open pull requests, most recently updated first.
const listPullRequests = (owner: string, repo: string) =>
    apiFetch<PullRequestList>(`${repoPath(owner, repo)}/pulls`, {
        cache: "no-store",
    });

export { listBranches, listPullRequests, listRepositories };
