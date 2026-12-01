"use client";

import { use, useCallback, useState } from "react";

import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { UnavailableModeNotice } from "@/components/reviews/unavailable-mode-notice";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import { useSelectSearch } from "@/hooks/use-select-search";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type {
    GithubChoices,
    PullRequestChoice,
    RepositoryChoice,
} from "@/lib/types/github";
import {
    pullRequestChoices,
    pullRequestOptions,
} from "@/lib/utils/github/github-options";

// One of the picked repository's open pull requests, searchable, submitted
// as its URL. Suspends while they load. With more than 100 open, typing
// searches all of them by title or number. With none open, a notice saying
// why replaces the field and the private-repository notice.
const PullRequestField = ({
    choices,
    repository,
}: {
    choices: GithubChoices;
    repository: RepositoryChoice;
}) => {
    const listing = use(choices.pulls(repository.full_name));
    const unavailable = useUnavailableMode("pull_request", repository, choices);
    const [selected, setSelected] = useState<PullRequestChoice | null>(null);
    const search = useSelectSearch(
        useCallback(
            (query: string) => choices.pulls(repository.full_name, query),
            [choices, repository.full_name],
        ),
        listing.success && listing.data.truncated,
    );
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    if (unavailable) return <UnavailableModeNotice message={unavailable} />;
    const pulls = pullRequestChoices(
        (search.found ?? listing.data).pull_requests,
        selected,
    );

    return (
        <>
            <Field>
                <SearchableSelectField
                    label="Pull request"
                    name="pull_request_url"
                    placeholder="Choose a pull request"
                    searchLabel="Search pull requests"
                    options={pullRequestOptions(pulls)}
                    selectedKey={selected?.html_url ?? null}
                    onSelectionChange={(key) =>
                        setSelected(
                            pulls.find((pull) => pull.html_url === key) ?? null,
                        )
                    }
                    {...search.field}
                    isRequired
                />
            </Field>
            {repository.private && <PrivateCodeNotice storesChanges />}
        </>
    );
};

export { PullRequestField };
