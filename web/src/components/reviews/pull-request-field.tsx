"use client";

import { use } from "react";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { SearchableSelectField } from "@/components/ui/select/searchable-select-field";
import type { GithubChoices } from "@/lib/types/github";
import { pullRequestOptions } from "@/lib/utils/github/github-options";

// One of the picked repository's open pull requests, searchable, submitted
// as its URL. Suspends while they load.
const PullRequestField = ({
    choices,
    fullName,
}: {
    choices: GithubChoices;
    fullName: string;
}) => {
    const listing = use(choices.pulls(fullName));
    if (!listing.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{listing.error.message}</AlertDescription>
            </Alert>
        );
    const { pull_requests: pulls, truncated } = listing.data;

    return (
        <Field>
            <SearchableSelectField
                label="Pull request"
                name="pull_request_url"
                placeholder="Choose a pull request"
                searchLabel="Search pull requests"
                options={pullRequestOptions(pulls)}
                isRequired
            />
            {(pulls.length === 0 || truncated) && (
                <FieldDescription>
                    {pulls.length === 0
                        ? "This repository has no open pull requests."
                        : "Only the 100 most recently updated pull requests are listed."}
                </FieldDescription>
            )}
        </Field>
    );
};

export { PullRequestField };
