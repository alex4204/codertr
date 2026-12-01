# Repository picker contract (`/github`)

FastAPI lists what the signed-in user can review, so the new-review form can offer dropdowns instead of pasted links, and checks pasted links. Next.js calls these through its server-side API client. Change this file only when the contract changes, and in the same commit as the code.

All endpoints are `GET`, require the signed-in session, return the shared envelope and send `Cache-Control: no-store`. They read GitHub with the user's GitHub App token, so they only ever show what that user can read: public repositories, and private ones the app is installed on.

## Endpoints

| Method and path                                    | Success `data`                                                            | Notes                                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /github/repos`                                | `{repos: RepositoryChoice[], truncated, install_url}`                     | Repositories in the app's installations that the user can read, most recently pushed first. At most 10 installations and 100 repositories each. |
| `GET /github/repos/{owner}/{repo}/branches?query=` | `{branches: [{name}], truncated}`                                         | Any readable repository, installed or not. See listing and search.                                                                              |
| `GET /github/repos/{owner}/{repo}/pulls?query=`    | `{pull_requests: PullRequestChoice[], truncated}`                         | Open pull requests only. See listing and search.                                                                                                |
| `GET /github/resolve?url=`                         | `{repository: RepositoryChoice, pull_request: PullRequestChoice \| null}` | Checks a pasted link. See resolving links.                                                                                                      |

```text
RepositoryChoice {
  full_name, owner, name: string
  private: boolean
  default_branch: string
  html_url: string
  pushed_at: datetime | null
}

PullRequestChoice {
  number: number
  title: string
  state: "open" | "closed" | "merged"
  head_ref, base_ref: string
  html_url: string
}
```

- `install_url` is where the user installs the GitHub App or changes which repositories it can read. Show it when the list is empty or a repository is missing. It is null when the API has no `GITHUB_APP_SLUG`.
- Public repositories outside the installations are not listed, but they work everywhere else: branches, pull requests, resolving and reviews.
- Create the review with the existing `POST /reviews` bodies, built from the picked repository: `repo_url` is `html_url`, a branch is `head_branch`, and a pull request's `html_url` is `pull_request_url`.

## Listing and search

- **Without `query`**: the first 100 branches (GitHub's order), or the 100 most recently updated open pull requests. `truncated` means there may be more.
- **With `query`** (1–100 characters, trimmed; only spaces is the same as none): searches every branch or open pull request, ignoring case, and returns the 100 most relevant. Ranking: exact match, then a match at the start, then at the start of a word (after `/`, `-`, `_`, `.` or a space, so `login` finds `feature/login`), then anywhere. Ties keep the unfiltered order. Pull requests match on title, and an exact number (`12` or `#12`) ranks first.
- With `query`, `truncated` is true when more than 100 matched, or when the repository has more than 1,000 branches or open pull requests and only the first 1,000 were searched. Suggest a more specific search.
- The full listing is kept for 60 seconds per repository, so search as the user types (debounced). A new branch or pull request can take up to a minute to appear in search results. Access is still checked on every request.

## Resolving links

- Accepts a repository link (`https://github.com/owner/repo`, optionally ending in `.git`) or a pull request link (`https://github.com/owner/repo/pull/123`), with the same parsing and access rules as `POST /reviews`. A link containing `/pull/` is checked as a pull request link. The web never parses GitHub links itself.
- `pull_request` is set only for a pull request link. It can be in any state; `state` says which, so the web can label closed or merged ones. The list endpoint above still offers open ones only.

## Errors

- `repo_not_found` (404) for a repository the user cannot read, including invalid names, so existence is not leaked.
- `resolve` only: `invalid_repo_url` and `invalid_pull_request_url` (422), and `pull_request_not_found` (404), also when a fork head is unreadable or deleted. A resolved link always creates successfully, unless GitHub changes in between.
- Also `unauthenticated`, `github_reauthorization_required` (401), `github_rate_limited` (429 with `Retry-After`), `github_unavailable` (502) and `validation_error` (422) for an empty or over-long `query` or `url`.
