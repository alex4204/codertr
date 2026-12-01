import { z } from "zod";

import type { githubChoices } from "@/lib/utils/github/github-choices";

// Schemas

// The repository picker contract (api/app/routes/github/AGENTS.md).
// FastAPI's responses are trusted as typed; the schemas derive the types.

// A repository the user can review through the GitHub App.
const repositoryChoiceSchema = z.object({
    full_name: z.string(),
    owner: z.string(),
    name: z.string(),
    private: z.boolean(),
    default_branch: z.string(),
    html_url: z.string(),
    pushed_at: z.iso.datetime({ offset: true }).nullable(),
});

// `install_url` is where the user adds or changes the app's repositories;
// null when the API isn't configured with the app.
const repositoryListSchema = z.object({
    repos: z.array(repositoryChoiceSchema),
    truncated: z.boolean(),
    install_url: z.string().nullable(),
});

const branchListSchema = z.object({
    branches: z.array(z.object({ name: z.string() })),
    truncated: z.boolean(),
});

// The list only offers open pull requests; a pasted link can be any state.
const pullRequestStateSchema = z.enum(["open", "closed", "merged"]);

const pullRequestChoiceSchema = z.object({
    number: z.number(),
    title: z.string(),
    state: pullRequestStateSchema,
    head_ref: z.string(),
    base_ref: z.string(),
    html_url: z.string(),
});

const pullRequestListSchema = z.object({
    pull_requests: z.array(pullRequestChoiceSchema),
    truncated: z.boolean(),
});

// A pasted link, checked by FastAPI: its repository, and the pull request
// when it was a pull request link.
const resolvedLinkSchema = z.object({
    repository: repositoryChoiceSchema,
    pull_request: pullRequestChoiceSchema.nullable(),
});

// What the browser may ask the GitHub Route Handler to list for a repository.
const repositoryListingSchema = z.enum(["branches", "pulls"]);

// Where the new-review form takes its target from: the user's repositories
// in dropdowns, or any public repository by URL.
const targetSourceSchema = z.enum(["mine", "public"]);

// Inferred types

type RepositoryChoice = z.infer<typeof repositoryChoiceSchema>;
type RepositoryList = z.infer<typeof repositoryListSchema>;
type BranchList = z.infer<typeof branchListSchema>;
type PullRequestChoice = z.infer<typeof pullRequestChoiceSchema>;
type PullRequestList = z.infer<typeof pullRequestListSchema>;
type PullRequestState = z.infer<typeof pullRequestStateSchema>;
type ResolvedLink = z.infer<typeof resolvedLinkSchema>;
type TargetSource = z.infer<typeof targetSourceSchema>;
type RepositoryListing = z.infer<typeof repositoryListingSchema>;

// A repository's branches and open pull requests, searches of them, and
// pasted links, each read once per form.
type GithubChoices = ReturnType<typeof githubChoices>;

export {
    branchListSchema,
    pullRequestChoiceSchema,
    pullRequestListSchema,
    pullRequestStateSchema,
    repositoryChoiceSchema,
    repositoryListingSchema,
    repositoryListSchema,
    resolvedLinkSchema,
    targetSourceSchema,
    type BranchList,
    type GithubChoices,
    type PullRequestChoice,
    type PullRequestList,
    type PullRequestState,
    type RepositoryChoice,
    type RepositoryList,
    type RepositoryListing,
    type ResolvedLink,
    type TargetSource,
};
