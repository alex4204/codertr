"use client";

import { Suspense, useActionState, useMemo, useState } from "react";

import { createReviewAction } from "@/app/(site)/reviews/actions";
import { AvailableSubmitButton } from "@/components/reviews/available-submit-button";
import { MicrophoneCheck } from "@/components/reviews/microphone-check";
import { PublicTargetFields } from "@/components/reviews/public-target-fields";
import { RepositoryPicker } from "@/components/reviews/repository-picker";
import { ReviewSubmitButton } from "@/components/reviews/review-submit-button";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { TextLink } from "@/components/ui/link/text-link";
import { RadioCard } from "@/components/ui/radio-group/radio-card";
import { RadioGroup } from "@/components/ui/radio-group/radio-group";
import { Tabs } from "@/components/ui/tabs/tabs";
import { TabsContent } from "@/components/ui/tabs/tabs-content";
import { TabsList } from "@/components/ui/tabs/tabs-list";
import { TabsTrigger } from "@/components/ui/tabs/tabs-trigger";
import { useCountdown } from "@/hooks/use-countdown";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useMicrophoneCheck } from "@/hooks/use-microphone-check";
import type { ApiResponse } from "@/lib/types/api";
import {
    targetSourceSchema,
    type RepositoryList,
    type TargetSource,
} from "@/lib/types/github";
import { reviewModeSchema, type ReviewMode } from "@/lib/types/reviews";
import { githubChoices } from "@/lib/utils/github/github-choices";
import { linkCheckDelayMs } from "@/lib/utils/reviews/link-fields";
import { reviewModes } from "@/lib/utils/reviews/review-modes";
import { targetSources } from "@/lib/utils/reviews/target-sources";
import { withCountdown } from "@/lib/utils/with-countdown";

// Choose what to review, from the user's repositories or any public one by
// URL, check the microphone, then create the review and go to its room. One
// panel serves every review type, so what was picked or typed carries over
// when the type changes, and only the current type's fields are mounted, so
// the form submits just those. A pasted link is checked once typing pauses,
// then offers the same fields as a picked repository. Continue stays
// disabled until there is a repository, and while the type can't be used
// on it, and while the review is being created. The microphone check is local
// only and never starts a call.
const NewReviewForm = ({
    repositories,
}: {
    repositories: ApiResponse<RepositoryList>;
}) => {
    const [state, formAction, isPending] = useActionState(
        withCountdown(createReviewAction),
        null,
    );
    const waitFor = useCountdown(state?.wait);
    const [mode, setMode] = useState<ReviewMode>("repo");
    const [source, setSource] = useState<TargetSource>(
        repositories.success && repositories.data.repos.length > 0
            ? "mine"
            : "public",
    );
    const [repositoryName, setRepositoryName] = useState(
        repositories.success
            ? repositories.data.repos[0]?.full_name
            : undefined,
    );
    const [publicUrl, setPublicUrl] = useState("");
    const checkedUrl = useDebouncedValue(publicUrl.trim(), linkCheckDelayMs);
    const repository =
        source === "mine" && repositories.success
            ? repositories.data.repos.find(
                  (repo) => repo.full_name === repositoryName,
              )
            : undefined;
    const choices = useMemo(() => githubChoices(), []);
    const microphone = useMicrophoneCheck();
    const microphoneReady =
        microphone.status === "listening" || microphone.status === "passed";

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2>What do you want to review?</h2>
                </CardTitle>
                <CardDescription>
                    One of your repositories, or any public one, as a whole, a
                    branch or a pull request. CodeRTR only reads the code; it
                    never changes anything on GitHub.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form action={formAction} className="space-y-6">
                    <input type="hidden" name="mode" value={mode} />
                    <RadioGroup
                        aria-label="Review from"
                        orientation="horizontal"
                        value={source}
                        onChange={(value) =>
                            setSource(
                                targetSourceSchema.catch(source).parse(value),
                            )
                        }
                        className="grid gap-3 sm:grid-cols-2"
                    >
                        {targetSourceSchema.options.map((option) => (
                            <RadioCard
                                key={option}
                                value={option}
                                title={targetSources[option].label}
                                description={targetSources[option].description}
                            />
                        ))}
                    </RadioGroup>
                    <Tabs
                        selectedKey={mode}
                        onSelectionChange={(key) =>
                            setMode(reviewModeSchema.catch(mode).parse(key))
                        }
                    >
                        <TabsList aria-label="Review type" className="w-full">
                            {reviewModeSchema.options.map((option) => (
                                <TabsTrigger key={option} id={option}>
                                    {reviewModes[option].label}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                        <TabsContent id={mode} className="space-y-4 pt-2">
                            <p className="text-muted-foreground">
                                {reviewModes[mode].description}
                            </p>
                            {source === "mine" ? (
                                <RepositoryPicker
                                    mode={mode}
                                    repositories={repositories}
                                    repository={repository}
                                    onRepositoryChange={setRepositoryName}
                                    choices={choices}
                                />
                            ) : (
                                <PublicTargetFields
                                    mode={mode}
                                    url={publicUrl}
                                    checkedUrl={checkedUrl}
                                    onUrlChange={setPublicUrl}
                                    choices={choices}
                                />
                            )}
                        </TabsContent>
                    </Tabs>
                    <MicrophoneCheck
                        status={microphone.status}
                        level={microphone.level}
                        onStart={microphone.start}
                        onStop={microphone.stop}
                    />
                    {state && (
                        <Alert variant="destructive">
                            <AlertDescription>
                                {state.message}{" "}
                                {state.isFull && (
                                    <TextLink href="/reviews">
                                        Go to your reviews
                                    </TextLink>
                                )}
                            </AlertDescription>
                        </Alert>
                    )}
                    <Suspense
                        fallback={
                            <ReviewSubmitButton
                                isDisabled
                                isPending={isPending}
                                waitFor={waitFor}
                            />
                        }
                    >
                        <AvailableSubmitButton
                            mode={mode}
                            source={source}
                            repository={repository}
                            checkedUrl={checkedUrl}
                            choices={choices}
                            isDisabled={
                                !microphoneReady ||
                                (source === "public" &&
                                    publicUrl.trim() !== checkedUrl)
                            }
                            isPending={isPending}
                            waitFor={waitFor}
                        />
                    </Suspense>
                </form>
            </CardContent>
        </Card>
    );
};

export { NewReviewForm };
