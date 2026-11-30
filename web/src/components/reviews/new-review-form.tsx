"use client";

import { CodeBracketSquareIcon } from "@heroicons/react/24/outline";
import { useActionState, useMemo, useState } from "react";

import { createReviewAction } from "@/app/(site)/reviews/actions";
import { MicrophoneCheck } from "@/components/reviews/microphone-check";
import { PublicTargetFields } from "@/components/reviews/public-target-fields";
import { RepositoryPicker } from "@/components/reviews/repository-picker";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { Spinner } from "@/components/ui/spinner";
import { Tabs } from "@/components/ui/tabs/tabs";
import { TabsContent } from "@/components/ui/tabs/tabs-content";
import { TabsList } from "@/components/ui/tabs/tabs-list";
import { TabsTrigger } from "@/components/ui/tabs/tabs-trigger";
import { ToggleGroup } from "@/components/ui/toggle-group/toggle-group";
import { ToggleGroupItem } from "@/components/ui/toggle-group/toggle-group-item";
import { useCountdown } from "@/hooks/use-countdown";
import { useMicrophoneCheck } from "@/hooks/use-microphone-check";
import type { ApiResponse } from "@/lib/types/api";
import {
    targetSourceSchema,
    type RepositoryList,
    type TargetSource,
} from "@/lib/types/github";
import { reviewModeSchema, type ReviewMode } from "@/lib/types/reviews";
import { githubChoices } from "@/lib/utils/github/github-choices";
import { reviewModes } from "@/lib/utils/reviews/review-modes";
import { targetSources } from "@/lib/utils/reviews/target-sources";
import { withCountdown } from "@/lib/utils/with-countdown";

// Choose what to review, from the user's repositories or any public one by
// URL, check the microphone, then create the review and go to its room. Only
// the selected tab's fields are mounted, so the form submits just those. The
// microphone check is local only and never starts a call. The idempotency
// key comes from the page load, unless the action had to replace it.
const NewReviewForm = ({
    idempotencyKey,
    repositories,
}: {
    idempotencyKey: string;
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
                    <input
                        type="hidden"
                        name="idempotency_key"
                        value={state?.idempotencyKey ?? idempotencyKey}
                    />
                    <input type="hidden" name="mode" value={mode} />
                    <ToggleGroup
                        aria-label="Choose from"
                        variant="outline"
                        selectionMode="single"
                        disallowEmptySelection
                        selectedKeys={[source]}
                        onSelectionChange={(keys) =>
                            setSource(
                                targetSourceSchema
                                    .catch(source)
                                    .parse([...keys][0]),
                            )
                        }
                    >
                        {targetSourceSchema.options.map((option) => (
                            <ToggleGroupItem key={option} id={option}>
                                {targetSources[option].label}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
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
                        {reviewModeSchema.options.map((option) => (
                            <TabsContent
                                key={option}
                                id={option}
                                className="space-y-4 pt-2"
                            >
                                <p className="text-muted-foreground">
                                    {reviewModes[option].description}
                                </p>
                                {source === "mine" ? (
                                    <RepositoryPicker
                                        mode={option}
                                        repositories={repositories}
                                        choices={choices}
                                    />
                                ) : (
                                    <PublicTargetFields mode={option} />
                                )}
                            </TabsContent>
                        ))}
                    </Tabs>
                    <MicrophoneCheck
                        status={microphone.status}
                        level={microphone.level}
                        onStart={microphone.start}
                        onStop={microphone.stop}
                    />
                    {state && (
                        <Alert variant="destructive">
                            <AlertDescription>{state.message}</AlertDescription>
                        </Alert>
                    )}
                    <Button
                        type="submit"
                        isDisabled={
                            !microphoneReady || isPending || waitFor > 0
                        }
                    >
                        {isPending ? (
                            <Spinner aria-hidden="true" />
                        ) : (
                            <CodeBracketSquareIcon aria-hidden="true" />
                        )}
                        {waitFor > 0
                            ? `Try again in ${waitFor}s`
                            : "Continue to review"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
};

export { NewReviewForm };
