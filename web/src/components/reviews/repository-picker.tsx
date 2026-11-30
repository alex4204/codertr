"use client";

import { Suspense, useState } from "react";

import { BranchFields } from "@/components/reviews/branch-fields";
import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { PullRequestField } from "@/components/reviews/pull-request-field";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { FieldLabel } from "@/components/ui/field/field-label";
import { NativeSelect } from "@/components/ui/native-select/native-select";
import { NativeSelectOption } from "@/components/ui/native-select/native-select-option";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiResponse } from "@/lib/types/api";
import type { GithubChoices, RepositoryList } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";

// The user's own repositories (those the GitHub App can read) in dropdowns:
// the repository, then for a branch or pull request review the branches or
// open pull requests it has. Submits the same fields as typing them in.
const RepositoryPicker = ({
    mode,
    repositories,
    choices,
}: {
    mode: ReviewMode;
    repositories: ApiResponse<RepositoryList>;
    choices: GithubChoices;
}) => {
    const list = repositories.success ? repositories.data : null;
    const [fullName, setFullName] = useState(list?.repos[0]?.full_name);
    const repository = list?.repos.find((repo) => repo.full_name === fullName);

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
                <FieldLabel htmlFor="repository">Repository</FieldLabel>
                <NativeSelect
                    id="repository"
                    value={repository.full_name}
                    onChange={(event) => setFullName(event.target.value)}
                >
                    {list?.repos.map((repo) => (
                        <NativeSelectOption
                            key={repo.full_name}
                            value={repo.full_name}
                        >
                            {repo.full_name}
                            {repo.private ? " (private)" : ""}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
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
                        fullName={repository.full_name}
                    />
                )}
            </Suspense>
            {repository.private && <PrivateCodeNotice />}
        </>
    );
};

export { RepositoryPicker };
