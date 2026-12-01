"use client";

import { Suspense } from "react";

import { LinkField } from "@/components/reviews/link-field";
import { LinkedTarget } from "@/components/reviews/linked-target";
import { Spinner } from "@/components/ui/spinner";
import type { GithubChoices } from "@/lib/types/github";
import type { ReviewMode } from "@/lib/types/reviews";

// Any public repository (or a private one the app can read) by pasted link.
// `url` is what is typed; `checkedUrl` follows it once typing pauses, and is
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
            <LinkField mode={mode} value={url} onChange={onUrlChange} />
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
