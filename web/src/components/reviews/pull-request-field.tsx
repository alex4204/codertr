"use client";

import { use } from "react";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { FieldLabel } from "@/components/ui/field/field-label";
import { NativeSelect } from "@/components/ui/native-select/native-select";
import { NativeSelectOption } from "@/components/ui/native-select/native-select-option";
import type { GithubChoices } from "@/lib/types/github";

// One of the picked repository's open pull requests, submitted as its URL.
// Suspends while they load.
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
            <FieldLabel htmlFor="pull_request_url">Pull request</FieldLabel>
            <NativeSelect
                id="pull_request_url"
                name="pull_request_url"
                required
            >
                {pulls.map((pull) => (
                    <NativeSelectOption key={pull.number} value={pull.html_url}>
                        #{pull.number} {pull.title} ({pull.head_ref} →{" "}
                        {pull.base_ref})
                    </NativeSelectOption>
                ))}
            </NativeSelect>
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
