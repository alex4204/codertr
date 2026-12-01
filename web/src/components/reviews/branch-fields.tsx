"use client";

import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { use, useState } from "react";

import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { UnavailableModeNotice } from "@/components/reviews/unavailable-mode-notice";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";
import {
    baseBranchOptions,
    headBranchOptions,
} from "@/lib/utils/github/github-options";

// The branch to review and the one to compare with, searchable, from the
// picked repository's branches. Suspends while they load. The comparison
// starts on the default branch and can always go back to it; neither list
// offers the branch chosen in the other, and Reset puts both back. With only
// the default branch there is nothing to review, so a notice saying why
// replaces the fields and the private-repository notice.
const BranchFields = ({
    choices,
    repository,
}: {
    choices: GithubChoices;
    repository: RepositoryChoice;
}) => {
    const listing = use(choices.branches(repository.full_name));
    const unavailable = useUnavailableMode("branch", repository, choices);
    const defaultBranch = repository.default_branch;
    const [head, setHead] = useState<string | null>(null);
    const [base, setBase] = useState(defaultBranch);
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    if (unavailable) return <UnavailableModeNotice message={unavailable} />;
    const names = listing.data.branches.map(({ name }) => name);

    return (
        <>
            <Field>
                <SearchableSelectField
                    label="Branch to review"
                    name="head_branch"
                    placeholder="Choose a branch"
                    searchLabel="Search branches"
                    options={headBranchOptions(names, defaultBranch, base)}
                    selectedKey={head}
                    onSelectionChange={(key) =>
                        setHead(key === null ? null : String(key))
                    }
                    isRequired
                />
            </Field>
            <Field>
                <SearchableSelectField
                    label="Compare with"
                    name="base_branch"
                    searchLabel="Search branches"
                    options={baseBranchOptions(names, defaultBranch, head)}
                    selectedKey={base}
                    onSelectionChange={(key) =>
                        setBase(key ? String(key) : defaultBranch)
                    }
                />
                {listing.data.truncated && (
                    <FieldDescription>
                        Only the first 100 branches are listed. Choose Any
                        public repository to type another branch name.
                    </FieldDescription>
                )}
            </Field>
            <Button
                variant="outline"
                size="sm"
                isDisabled={head === null && base === defaultBranch}
                onPress={() => {
                    setHead(null);
                    setBase(defaultBranch);
                }}
            >
                <ArrowPathIcon aria-hidden="true" />
                Reset branches
            </Button>
            {repository.private && <PrivateCodeNotice storesChanges />}
        </>
    );
};

export { BranchFields };
