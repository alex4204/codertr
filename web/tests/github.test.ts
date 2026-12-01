import { afterEach, describe, expect, test, vi } from "vitest";

import { GET } from "@/app/api/github/repos/[owner]/[repo]/[list]/route";
import { GET as resolveGET } from "@/app/api/github/resolve/route";
import { githubChoices } from "@/lib/utils/github/github-choices";
import {
    baseBranchOptions,
    headBranchOptions,
    pullRequestChoices,
} from "@/lib/utils/github/github-options";
import {
    noOpenPullRequests,
    onlyDefaultBranch,
} from "@/lib/utils/github/mode-availability";
import { withCountdown } from "@/lib/utils/with-countdown";
import { listRepositories } from "@/services/github/github";

const envelope = (data: unknown) =>
    Response.json({ success: true, data, error: null });

const respondWith = (response: Response) => {
    const fetch = vi.fn(() => Promise.resolve(response));
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const firstUrl = (fetch: ReturnType<typeof respondWith>) =>
    String((fetch.mock.calls[0] as unknown as [URL | string])[0]);

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("repository services", () => {
    test("lists the user's repositories without caching", async () => {
        const fetch = respondWith(
            envelope({ repos: [], truncated: false, install_url: null }),
        );
        await listRepositories();
        const [url, init] = fetch.mock.calls[0] as unknown as [
            URL,
            RequestInit,
        ];
        expect(url.pathname).toBe("/github/repos");
        expect(init.cache).toBe("no-store");
    });
});

describe("GitHub Route Handler", () => {
    const get = (list: string, owner = "acme", repo = "api", search = "") =>
        GET(new Request(`http://localhost:3000/${search}`), {
            params: Promise.resolve({ owner, repo, list }),
        });

    test("forwards branches and pull requests for the repository", async () => {
        const fetch = respondWith(envelope({ branches: [], truncated: false }));
        const response = await get("branches", "acme", "my api");
        expect(response.status).toBe(200);
        expect(new URL(firstUrl(fetch)).pathname).toBe(
            "/github/repos/acme/my%20api/branches",
        );

        const pulls = respondWith(
            envelope({ pull_requests: [], truncated: false }),
        );
        await get("pulls");
        expect(new URL(firstUrl(pulls)).pathname).toBe(
            "/github/repos/acme/api/pulls",
        );
    });

    test("forwards a search, trimmed, and nothing for an empty one", async () => {
        const fetch = respondWith(envelope({ branches: [], truncated: false }));
        await get("branches", "acme", "api", "?query=%20login%20");
        expect(new URL(firstUrl(fetch)).searchParams.get("query")).toBe(
            "login",
        );

        const plain = respondWith(envelope({ branches: [], truncated: false }));
        await get("branches", "acme", "api", "?query=%20%20");
        expect(new URL(firstUrl(plain)).search).toBe("");
    });

    test("forwards a pasted link to be resolved", async () => {
        const fetch = respondWith(
            envelope({ repository: {}, pull_request: null }),
        );
        const link = "https://github.com/acme/api/pull/12";
        const response = await resolveGET(
            new Request(
                `http://localhost:3000/api/github/resolve?${new URLSearchParams({ url: link })}`,
            ),
        );
        expect(response.status).toBe(200);
        const url = new URL(firstUrl(fetch));
        expect(url.pathname).toBe("/github/resolve");
        expect(url.searchParams.get("url")).toBe(link);
    });

    test("never forwards anything else", async () => {
        const fetch = respondWith(envelope({}));
        expect((await get("collaborators")).status).toBe(404);
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe("githubChoices", () => {
    test("reads each repository's branches once, through the Route Handler", async () => {
        const fetch = respondWith(envelope({ branches: [], truncated: false }));
        const choices = githubChoices();
        await Promise.all([
            choices.branches("acme/api"),
            choices.branches("acme/api"),
        ]);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(firstUrl(fetch)).toBe("/api/github/repos/acme/api/branches");
    });

    test("reads each search and pasted link once", async () => {
        const fetch = respondWith(envelope({ branches: [], truncated: false }));
        const choices = githubChoices();
        await Promise.all([
            choices.branches("acme/api", " login "),
            choices.branches("acme/api", "login"),
            choices.resolve("https://github.com/acme/api"),
            choices.resolve("https://github.com/acme/api"),
        ]);
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(
            (fetch.mock.calls as unknown as [string][]).map(([url]) => url),
        ).toEqual([
            "/api/github/repos/acme/api/branches?query=login",
            "/api/github/resolve?url=https%3A%2F%2Fgithub.com%2Facme%2Fapi",
        ]);
    });
});

describe("withCountdown", () => {
    test("adds a countdown from now when the result says to wait", async () => {
        vi.useFakeTimers({ now: 1_000 });
        const limited = withCountdown(async () => ({
            message: "Slow down",
            retryAfter: 30,
        }));
        expect(await limited()).toEqual({
            message: "Slow down",
            retryAfter: 30,
            wait: { startedAt: 1_000, seconds: 30 },
        });
        expect(await withCountdown(async () => null)()).toBeNull();
    });
});

describe("review type availability", () => {
    test("a branch review needs a branch besides the default one", () => {
        const branches = (...names: string[]) => ({
            branches: names.map((name) => ({ name })),
            truncated: false,
        });

        expect(onlyDefaultBranch(branches("main"), "main")).toBe(true);
        expect(onlyDefaultBranch(branches(), "main")).toBe(true);
        expect(onlyDefaultBranch(branches("main", "feature"), "main")).toBe(
            false,
        );
    });

    test("a pull request review needs an open pull request", () => {
        const pull = {
            number: 1,
            title: "Add login",
            state: "open" as const,
            head_ref: "feature",
            base_ref: "main",
            html_url: "https://github.com/octo/app/pull/1",
        };

        expect(
            noOpenPullRequests({ pull_requests: [], truncated: false }),
        ).toBe(true);
        expect(
            noOpenPullRequests({ pull_requests: [pull], truncated: false }),
        ).toBe(false);
    });
});

describe("branch options", () => {
    const names = ["main", "feature", "fix"];
    const ids = (options: { id: unknown }[]) => options.map(({ id }) => id);

    test("the branch to review is never the default or the comparison", () => {
        expect(ids(headBranchOptions(names, "main", "main", null))).toEqual([
            "feature",
            "fix",
        ]);
        expect(ids(headBranchOptions(names, "main", "fix", null))).toEqual([
            "feature",
        ]);
    });

    test("the comparison always offers the default branch first", () => {
        expect(ids(baseBranchOptions(names, "main", null, "main"))).toEqual([
            "main",
            "feature",
            "fix",
        ]);
        expect(
            ids(baseBranchOptions(names, "main", "feature", "main")),
        ).toEqual(["main", "fix"]);
        expect(ids(baseBranchOptions([], "main", null, "main"))).toEqual([
            "main",
        ]);
    });

    test("a chosen branch stays listed when a search didn't find it", () => {
        expect(ids(headBranchOptions(["fix"], "main", "main", "old"))).toEqual([
            "old",
            "fix",
        ]);
        expect(ids(baseBranchOptions(["fix"], "main", null, "old"))).toEqual([
            "main",
            "old",
            "fix",
        ]);
    });
});

describe("pull request choices", () => {
    const pull = (number: number) => ({
        number,
        title: `Change ${number}`,
        state: "open" as const,
        head_ref: "feature",
        base_ref: "main",
        html_url: `https://github.com/acme/api/pull/${number}`,
    });

    test("keep the chosen pull request listed when a search didn't find it", () => {
        expect(
            pullRequestChoices([pull(2)], pull(1)).map(({ number }) => number),
        ).toEqual([1, 2]);
        expect(pullRequestChoices([pull(1)], pull(1))).toHaveLength(1);
        expect(pullRequestChoices([pull(2)], null)).toHaveLength(1);
    });
});
