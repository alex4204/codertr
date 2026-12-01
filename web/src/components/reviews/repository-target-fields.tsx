"use client";

import { Suspense } from "react";

import { BranchFields } from "@/components/reviews/branch-fields";
import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { PullRequestField } from "@/components/reviews/pull-request-field";
import { Skeleton } from "@/components/ui/skeleton";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";

// What to review in a chosen repository, picked from the user's list or
// found from a pasted link: its URL for a whole-repository or branch review,
// then the branch or pull request dropdowns, which load by themselves.
// A private repository's notice shows here for a whole-repository review, and
// in the branch or pull request fields otherwise, so it never sits beside a
// notice that the review type can't be used.
const RepositoryTargetFields = ({
    mode,
    repository,
    choices,
}: {
    mode: ReviewMode;
    repository: RepositoryChoice;
    choices: GithubChoices;
}) => (
    <>
        {mode !== "pull_request" && (
            <input type="hidden" name="repo_url" value={repository.html_url} />
        )}
        <Suspense
            key={`${mode}:${repository.full_name}`}
            fallback={<Skeleton className="h-9 w-full" />}
        >
            {mode === "branch" && (
                <BranchFields choices={choices} repository={repository} />
            )}
            {mode === "pull_request" && (
                <PullRequestField choices={choices} repository={repository} />
            )}
        </Suspense>
        {mode === "repo" && repository.private && (
            <PrivateCodeNotice storesChanges={false} />
        )}
    </>
);

export { RepositoryTargetFields };
