"use client";

import { use } from "react";

import { PrivateCodeNotice } from "@/components/reviews/private-code-notice";
import { UnavailableModeNotice } from "@/components/reviews/unavailable-mode-notice";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import { useUnavailableMode } from "@/hooks/use-unavailable-mode";
import type { GithubChoices, RepositoryChoice } from "@/lib/types/github";
import { pullRequestOptions } from "@/lib/utils/github/github-options";

// One of the picked repository's open pull requests, searchable, submitted
// as its URL. Suspends while they load. With none open, a notice saying why
// replaces the field and the private-repository notice.
const PullRequestField = ({
    choices,
    repository,
}: {
    choices: GithubChoices;
    repository: RepositoryChoice;
}) => {
    const listing = use(choices.pulls(repository.full_name));
    const unavailable = useUnavailableMode("pull_request", repository, choices);
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    if (unavailable) return <UnavailableModeNotice message={unavailable} />;
    const { pull_requests: pulls, truncated } = listing.data;

    return (
        <>
            <Field>
                <SearchableSelectField
                    label="Pull request"
                    name="pull_request_url"
                    placeholder="Choose a pull request"
                    searchLabel="Search pull requests"
                    options={pullRequestOptions(pulls)}
                    isRequired
                />
                {truncated && (
                    <FieldDescription>
                        Only the 100 most recently updated pull requests are
                        listed.
                    </FieldDescription>
                )}
            </Field>
            {repository.private && <PrivateCodeNotice storesChanges />}
        </>
    );
};

export { PullRequestField };
