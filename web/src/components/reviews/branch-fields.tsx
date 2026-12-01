"use client";

import { use, useCallback, useState } from "react";

import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { UnavailableModeNotice } from "@/components/reviews/unavailable-mode-notice";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Field } from "@/components/ui/field/field";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import { useSelectSearch } from "@/hooks/use-select-search";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";
import {
    baseBranchOptions,
    headBranchOptions,
} from "@/lib/utils/github/github-options";

// The branch to review and the one to compare with, searchable, from the
// picked repository's branches. Suspends while they load. The comparison
// starts on the default branch and can always go back to it; neither list
// offers the branch chosen in the other, and Reset puts both back. With more
// than the first 100 branches, typing in either searches all of them. With only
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
    const search = useCallback(
        (query: string) => choices.branches(repository.full_name, query),
        [choices, repository.full_name],
    );
    const isTruncated = listing.success && listing.data.truncated;
    const headSearch = useSelectSearch(search, isTruncated);
    const baseSearch = useSelectSearch(search, isTruncated);
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    if (unavailable) return <UnavailableModeNotice message={unavailable} />;
    const names = ({ branches }: { branches: { name: string }[] }) =>
        branches.map(({ name }) => name);

    return (
        <>
            <Field>
                <SearchableSelectField
                    label="Branch to review"
                    name="head_branch"
                    placeholder="Choose a branch"
                    searchLabel="Search branches"
                    options={headBranchOptions(
                        names(headSearch.found ?? listing.data),
                        defaultBranch,
                        base,
                        head,
                    )}
                    {...headSearch.field}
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
                    options={baseBranchOptions(
                        names(baseSearch.found ?? listing.data),
                        defaultBranch,
                        head,
                        base,
                    )}
                    {...baseSearch.field}
                    selectedKey={base}
                    onSelectionChange={(key) =>
                        setBase(key ? String(key) : defaultBranch)
                    }
                />
            </Field>
            <Button
                variant="underline"
                className="h-auto px-0"
                isDisabled={head === null && base === defaultBranch}
                onPress={() => {
                    setHead(null);
                    setBase(defaultBranch);
                }}
            >
                Reset branches
            </Button>
            {repository.private && <PrivateCodeNotice storesChanges />}
        </>
    );
};

export { BranchFields };
