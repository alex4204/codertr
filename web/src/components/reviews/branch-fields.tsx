"use client";

import { use } from "react";

import { UnavailableModeNotice } from "@/components/reviews/unavailable-mode-notice";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";
import { branchOptions } from "@/lib/utils/github/github-options";

// The branch to review and the one to compare with, searchable, from the
// picked repository's branches. Suspends while they load. Leaving the
// comparison empty sends no base, so the API uses the default branch. With
// only the default branch there is nothing to review, so the fields are
// disabled under a notice saying why.
const BranchFields = ({
    choices,
    repository,
}: {
    choices: GithubChoices;
    repository: RepositoryChoice;
}) => {
    const listing = use(choices.branches(repository.full_name));
    const unavailable = useUnavailableMode("branch", repository, choices);
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    const options = branchOptions(
        listing.data.branches
            .map(({ name }) => name)
            .filter((name) => name !== repository.default_branch),
    );

    return (
        <>
            {unavailable && <UnavailableModeNotice message={unavailable} />}
            <Field>
                <SearchableSelectField
                    label="Branch to review"
                    name="head_branch"
                    placeholder="Choose a branch"
                    searchLabel="Search branches"
                    options={options}
                    isDisabled={unavailable !== null}
                    isRequired
                />
            </Field>
            <Field>
                <SearchableSelectField
                    label="Compare with"
                    name="base_branch"
                    placeholder={`${repository.default_branch} (the default branch)`}
                    searchLabel="Search branches"
                    options={options}
                    isDisabled={unavailable !== null}
                />
                {listing.data.truncated && (
                    <FieldDescription>
                        Only the first 100 branches are listed. Choose Any
                        public repository to type another branch name.
                    </FieldDescription>
                )}
            </Field>
        </>
    );
};

export { BranchFields };
