import type { ApiResponse } from "@/lib/types/api";
import type {
    BranchList,
    PullRequestList,
    RepositoryListing,
} from "@/lib/types/github";
import { browserFetch } from "@/lib/utils/browser-fetch";

// A picked repository's branches and open pull requests, through the GitHub
// Route Handler, as promises for React's use(). Each is read once while the
// form is open, failures included, so a render always gets the same promise;
// reloading the page tries again.
const githubChoices = () => {
    const kept = new Map<string, Promise<ApiResponse<unknown>>>();
    const list = <T>(fullName: string, listing: RepositoryListing) => {
        const url = `/api/github/repos/${fullName
            .split("/")
            .map(encodeURIComponent)
            .join("/")}/${listing}`;
        if (!kept.has(url)) kept.set(url, browserFetch<T>(url));
        return kept.get(url) as Promise<ApiResponse<T>>;
    };

    return {
        branches: (fullName: string) => list<BranchList>(fullName, "branches"),
        pulls: (fullName: string) => list<PullRequestList>(fullName, "pulls"),
    };
};

export { githubChoices };
