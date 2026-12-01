"use client";

import { RepositoryTargetFields } from "@/components/reviews/repository-target-fields";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import type { ApiResponse } from "@/lib/types/api";
import type {
    GithubChoices,
    RepositoryChoice,
    RepositoryList,
} from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";
import { repositoryOptions } from "@/lib/utils/github/github-options";

// The user's own repositories (those the GitHub App can read) in a dropdown,
// then what to review in the picked one. The form holds the picked
// repository, so it survives switching review type.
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
            <RepositoryTargetFields
                mode={mode}
                repository={repository}
                choices={choices}
            />
        </>
    );
};

export { RepositoryPicker };
