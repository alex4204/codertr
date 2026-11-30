# Repository picker contract (`/github`)

FastAPI lists what the signed-in user can review, so the new-review form can offer dropdowns instead of pasted links. Next.js calls these through its server-side API client. Change this file only when the contract changes, and in the same commit as the code.

All endpoints are `GET`, require the signed-in session, return the shared envelope and send `Cache-Control: no-store`. They read GitHub with the user's GitHub App token, so they only ever show what that user can read through the app.

## Endpoints

| Method and path                             | Success `data`                                                                | Notes                                                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /github/repos`                         | `{repos: RepositoryChoice[], truncated, install_url}`                         | Repositories in the app's installations that the user can read, most recently pushed first. At most 10 installations and 100 repositories each. |
| `GET /github/repos/{owner}/{repo}/branches` | `{branches: [{name}], truncated}`                                             | Up to 100 branches. `truncated` means there may be more.                                                                                        |
| `GET /github/repos/{owner}/{repo}/pulls`    | `{pull_requests: [{number, title, head_ref, base_ref, html_url}], truncated}` | Up to 100 open pull requests, most recently updated first. `truncated` means there may be more.                                                 |

```text
RepositoryChoice {
  full_name, owner, name: string
  private: boolean
  default_branch: string
  html_url: string
  pushed_at: datetime | null
}
```

- `install_url` is where the user installs the GitHub App or changes which repositories it can read. Show it when the list is empty or a repository is missing. It is null when the API has no `GITHUB_APP_SLUG`.
- Public repositories outside the installations are not listed. They stay reviewable by URL.
- Create the review with the existing `POST /reviews` bodies, built from the picked repository: `repo_url` is `html_url`, a branch is `head_branch`, and a pull request's `html_url` is `pull_request_url`.

## Errors

`repo_not_found` (404) for a repository the user cannot read, including invalid names, so existence is not leaked. Also `unauthenticated`, `github_reauthorization_required` (401), `github_rate_limited` (429 with `Retry-After`) and `github_unavailable` (502).
