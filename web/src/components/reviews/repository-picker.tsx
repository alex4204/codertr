"use client";

import { Suspense } from "react";

import { BranchFields } from "@/components/reviews/branch-fields";
import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { PullRequestField } from "@/components/reviews/pull-request-field";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiResponse } from "@/lib/types/api";
import type {
    GithubChoices,
    RepositoryChoice,
    RepositoryList,
} from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";
import { repositoryOptions } from "@/lib/utils/github/github-options";

// The user's own repositories (those the GitHub App can read) in dropdowns:
// the repository, then for a branch or pull request review the branches or
// open pull requests it has. Submits the same fields as typing them in. The
// form holds the picked repository, so it survives switching review type.
// A private repository's notice shows here for a whole-repository review, and
// in the branch or pull request fields otherwise, so it never sits beside a
// notice that the review type can't be used.
const RepositoryPicker = ({
    mode,
    repositories,
    repository,
    onRepositoryChange,
    choices,
}: {
    mode: ReviewMode;
    repositories: ApiResponse<RepositoryList>;
    repository: RepositoryChoice | undefined;
    onRepositoryChange: (fullName: string) => void;
    choices: GithubChoices;
}) => {
    const list = repositories.success ? repositories.data : null;

    if (!repositories.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>
                    {repositories.error.message} You can still review any public
                    repository by its URL.
                </AlertDescription>
            </Alert>
        );

    const addRepositories = list?.install_url && (
        <a
            href={list.install_url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
        >
            Choose which repositories CodeRTR can read
        </a>
    );

    if (!repository)
        return (
            <Alert>
                <AlertDescription>
                    CodeRTR can&apos;t read any of your repositories yet.{" "}
                    {addRepositories ??
                        "Ask whoever runs CodeRTR to set up its GitHub App."}
                </AlertDescription>
            </Alert>
        );

    return (
        <>
            <Field>
                <SearchableSelectField
                    label="Repository"
                    searchLabel="Search your repositories"
                    options={repositoryOptions(list?.repos ?? [])}
                    selectedKey={repository.full_name}
                    onSelectionChange={(key) =>
                        key && onRepositoryChange(String(key))
                    }
                />
                <FieldDescription>
                    {list?.truncated && "Not every repository is listed. "}
                    Missing one? {addRepositories}
                </FieldDescription>
            </Field>
            {mode !== "pull_request" && (
                <input
                    type="hidden"
                    name="repo_url"
                    value={repository.html_url}
                />
            )}
            <Suspense
                key={`${mode}:${repository.full_name}`}
                fallback={<Skeleton className="h-9 w-full" />}
            >
                {mode === "branch" && (
                    <BranchFields choices={choices} repository={repository} />
                )}
                {mode === "pull_request" && (
                    <PullRequestField
                        choices={choices}
                        repository={repository}
                    />
                )}
            </Suspense>
            {mode === "repo" && repository.private && (
                <PrivateCodeNotice storesChanges={false} />
            )}
        </>
    );
};

export { RepositoryPicker };
