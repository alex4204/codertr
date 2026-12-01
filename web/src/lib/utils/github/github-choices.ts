import type { ApiResponse } from "@/lib/types/api";
import type {
    BranchList,
    PullRequestList,
    RepositoryListing,
    ResolvedLink,
} from "@/lib/types/github";
import { browserFetch } from "@/lib/utils/browser-fetch";

// A chosen repository's branches and open pull requests, searches of them,
// and pasted links, through the GitHub Route Handlers, as promises for
// React's use(). Each is read once while the form is open, failures
// included, so a render always gets the same promise; reloading the page
// tries again.
const githubChoices = () => {
    const kept = new Map<string, Promise<ApiResponse<unknown>>>();
    const read = <T>(url: string) => {
        if (!kept.has(url)) kept.set(url, browserFetch<T>(url));
        return kept.get(url) as Promise<ApiResponse<T>>;
    };
    const list = <T>(
        fullName: string,
        listing: RepositoryListing,
        query: string,
    ) => {
        const path = fullName.split("/").map(encodeURIComponent).join("/");
        const search = query.trim()
            ? `?${new URLSearchParams({ query: query.trim() })}`
            : "";
        return read<T>(`/api/github/repos/${path}/${listing}${search}`);
    };

    return {
        branches: (fullName: string, query = "") =>
            list<BranchList>(fullName, "branches", query),
        pulls: (fullName: string, query = "") =>
            list<PullRequestList>(fullName, "pulls", query),
        resolve: (url: string) =>
            read<ResolvedLink>(
                `/api/github/resolve?${new URLSearchParams({ url })}`,
            ),
    };
};

export { githubChoices };
