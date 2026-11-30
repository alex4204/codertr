"use client";

import { CodeBracketSquareIcon } from "@heroicons/react/24/outline";
import { useActionState, useState } from "react";

import {
    createReviewAction,
    type CreateReviewState,
} from "@/app/(site)/reviews/actions";
import { MicrophoneCheck } from "@/components/reviews/microphone-check";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { FieldLabel } from "@/components/ui/field/field-label";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs } from "@/components/ui/tabs/tabs";
import { TabsContent } from "@/components/ui/tabs/tabs-content";
import { TabsList } from "@/components/ui/tabs/tabs-list";
import { TabsTrigger } from "@/components/ui/tabs/tabs-trigger";
import { useCountdown } from "@/hooks/use-countdown";
import { useMicrophoneCheck } from "@/hooks/use-microphone-check";
import type { Countdown } from "@/lib/types/api";
import { reviewModeSchema, type ReviewMode } from "@/lib/types/reviews";
import { reviewModes } from "@/lib/utils/reviews/review-modes";

const repoUrlField = (
    <Field>
        <FieldLabel htmlFor="repo_url">Repository URL</FieldLabel>
        <Input
            id="repo_url"
            name="repo_url"
            type="url"
            inputMode="url"
            placeholder="https://github.com/owner/repo"
            maxLength={2048}
            required
        />
    </Field>
);

// The fields for each mode. Only the selected tab's panel is mounted, so the
// form submits just that mode's fields.
const modeFields = {
    repo: repoUrlField,
    branch: (
        <>
            {repoUrlField}
            <Field>
                <FieldLabel htmlFor="head_branch">Branch to review</FieldLabel>
                <Input
                    id="head_branch"
                    name="head_branch"
                    placeholder="feature/new-login"
                    maxLength={255}
                    autoComplete="off"
                    spellCheck={false}
                    required
                />
            </Field>
            <Field>
                <FieldLabel htmlFor="base_branch">Compare with</FieldLabel>
                <Input
                    id="base_branch"
                    name="base_branch"
                    placeholder="The default branch"
                    maxLength={255}
                    autoComplete="off"
                    spellCheck={false}
                />
                <FieldDescription>
                    Optional. Leave empty to compare with the repository’s
                    default branch.
                </FieldDescription>
            </Field>
        </>
    ),
    pull_request: (
        <Field>
            <FieldLabel htmlFor="pull_request_url">Pull request URL</FieldLabel>
            <Input
                id="pull_request_url"
                name="pull_request_url"
                type="url"
                inputMode="url"
                placeholder="https://github.com/owner/repo/pull/123"
                maxLength={2048}
                required
            />
        </Field>
    ),
} satisfies Record<ReviewMode, React.ReactNode>;

type FormState = (CreateReviewState & { wait?: Countdown }) | null;

// The action's result, plus a countdown when the API is busy or rate limited.
const submit = async (
    previous: FormState,
    formData: FormData,
): Promise<FormState> => {
    const result = await createReviewAction(previous, formData);
    return result?.retryAfter
        ? {
              ...result,
              wait: { startedAt: Date.now(), seconds: result.retryAfter },
          }
        : result;
};

// Choose what to review, check the microphone, then create the review and go
// to its room. The microphone check is local only and never starts a call.
// The idempotency key comes from the page load, unless the action had to
// replace it.
const NewReviewForm = ({ idempotencyKey }: { idempotencyKey: string }) => {
    const [state, formAction, isPending] = useActionState(submit, null);
    const waitFor = useCountdown(state?.wait);
    const [mode, setMode] = useState<ReviewMode>("repo");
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
                    Any public GitHub repository, branch or pull request.
                    CodeRTR only reads the code; it never changes anything on
                    GitHub.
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
                    <Tabs
                        selectedKey={mode}
                        onSelectionChange={(key) =>
                            setMode(reviewModeSchema.parse(key))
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
                                {modeFields[option]}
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
