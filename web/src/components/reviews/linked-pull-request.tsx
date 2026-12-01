import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { Badge } from "@/components/ui/badge/badge";
import type { PullRequestChoice, RepositoryChoice } from "@/lib/types/github";
import { pullRequestLabel } from "@/lib/utils/github/github-options";
import { pullRequestStateLabels } from "@/lib/utils/github/pull-request-states";

// The pull request a pasted link points at, submitted as its URL. It can be
// closed or merged and still be reviewed, so those are labelled.
const LinkedPullRequest = ({
    pullRequest,
    repository,
}: {
    pullRequest: PullRequestChoice;
    repository: RepositoryChoice;
}) => (
    <>
        <input
            type="hidden"
            name="pull_request_url"
            value={pullRequest.html_url}
        />
        <div className="flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm">
            <span className="min-w-0">{pullRequestLabel(pullRequest)}</span>
            {pullRequest.state !== "open" && (
                <Badge variant="secondary">
                    {pullRequestStateLabels[pullRequest.state]}
                </Badge>
            )}
        </div>
        {repository.private && <PrivateCodeNotice storesChanges />}
    </>
);

export { LinkedPullRequest };
