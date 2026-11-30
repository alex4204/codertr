"use client";

import { use } from "react";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { FieldLabel } from "@/components/ui/field/field-label";
import { NativeSelect } from "@/components/ui/native-select/native-select";
import { NativeSelectOption } from "@/components/ui/native-select/native-select-option";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";

// The branch to review and the one to compare with, from the picked
// repository's branches. Suspends while they load. Comparing with the
// default branch sends no base, as the API expects.
const BranchFields = ({
    choices,
    repository,
}: {
    choices: GithubChoices;
    repository: RepositoryChoice;
}) => {
    const listing = use(choices.branches(repository.full_name));
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    const names = listing.data.branches
        .map(({ name }) => name)
        .filter((name) => name !== repository.default_branch);

    return (
        <>
            <Field>
                <FieldLabel htmlFor="head_branch">Branch to review</FieldLabel>
                <NativeSelect id="head_branch" name="head_branch" required>
                    {names.map((name) => (
                        <NativeSelectOption key={name} value={name}>
                            {name}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
                {names.length === 0 && (
                    <FieldDescription>
                        This repository only has its default branch.
                    </FieldDescription>
                )}
            </Field>
            <Field>
                <FieldLabel htmlFor="base_branch">Compare with</FieldLabel>
                <NativeSelect id="base_branch" name="base_branch">
                    <NativeSelectOption value="">
                        {repository.default_branch} (default)
                    </NativeSelectOption>
                    {names.map((name) => (
                        <NativeSelectOption key={name} value={name}>
                            {name}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
                {listing.data.truncated && (
                    <FieldDescription>
                        Only the first 100 branches are listed. Use “Any public
                        repository” to type another branch name.
                    </FieldDescription>
                )}
            </Field>
        </>
    );
};

export { BranchFields };
