"use client";

import { Suspense } from "react";

import { LinkedTarget } from "@/components/reviews/linked-target";
import { Field } from "@/components/ui/field/field";
import { FieldLabel } from "@/components/ui/field/field-label";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { GithubChoices } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";
import { linkFields } from "@/lib/utils/reviews/link-fields";

// Any public repository (or a private one the app can read) by pasted link.
// The link field isn't submitted itself: what it resolves to fills the form's
// fields. `url` is what is typed; `checkedUrl` follows it once typing pauses, and is
// what gets checked, so the API isn't asked about every keystroke.
const PublicTargetFields = ({
    mode,
    url,
    checkedUrl,
    onUrlChange,
    choices,
}: {
    mode: ReviewMode;
    url: string;
    checkedUrl: string;
    onUrlChange: (url: string) => void;
    choices: GithubChoices;
}) => {
    const checking = (
        <p
            id="github_link-check"
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
        >
            <Spinner aria-hidden="true" />
            Checking the link…
        </p>
    );

    return (
        <>
            <Field>
                <FieldLabel htmlFor="github_link">
                    {linkFields[mode].label}
                </FieldLabel>
                <Input
                    id="github_link"
                    type="url"
                    inputMode="url"
                    placeholder={linkFields[mode].placeholder}
                    maxLength={2048}
                    autoComplete="off"
                    spellCheck={false}
                    aria-describedby="github_link-check"
                    value={url}
                    onChange={(event) => onUrlChange(event.target.value)}
                />
            </Field>
            {url.trim() !== checkedUrl ? (
                url.trim() && checking
            ) : (
                <Suspense key={checkedUrl} fallback={checking}>
                    <LinkedTarget
                        mode={mode}
                        url={checkedUrl}
                        choices={choices}
                    />
                </Suspense>
            )}
        </>
    );
};

export { PublicTargetFields };
