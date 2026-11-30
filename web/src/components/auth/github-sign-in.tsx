"use client";

import { useActionState } from "react";

import { type SignInState, signInWithGithubAction } from "@/app/(auth)/actions";
import { GitHubIcon } from "@/components/icons/github-icon";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { Spinner } from "@/components/ui/spinner";
import { useCountdown } from "@/hooks/use-countdown";
import type { Countdown } from "@/lib/types/api";

type State = (SignInState & { wait?: Countdown }) | null;

// A failed start keeps its message, plus a countdown when rate limited.
// Success leaves the page for GitHub, so it never returns here.
const submit = async (): Promise<State> => {
    const result = await signInWithGithubAction();
    return result?.retryAfter
        ? {
              ...result,
              wait: { startedAt: Date.now(), seconds: result.retryAfter },
          }
        : result;
};

// The sign-in page's one card: what signing in allows, and a button that goes
// to GitHub. `error` is why the last attempt didn't finish, from the callback;
// a new attempt's own failure replaces it.
const GithubSignIn = ({ error }: { error?: string }) => {
    const [state, dispatch, pending] = useActionState(submit, null);
    const waitFor = useCountdown(state?.wait);
    const message = state ? state.message : error;

    return (
        <Card className="text-center">
            <CardHeader>
                <CardTitle>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Sign in
                    </h1>
                </CardTitle>
                <CardDescription>
                    CodeRTR only reads public repositories. It never changes
                    anything on GitHub.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form action={dispatch} className="space-y-4">
                    {message && (
                        <Alert variant="destructive" className="text-left">
                            <AlertDescription>{message}</AlertDescription>
                        </Alert>
                    )}
                    <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        isDisabled={pending || waitFor > 0}
                    >
                        {pending ? (
                            <Spinner aria-hidden="true" />
                        ) : (
                            <GitHubIcon className="size-5" />
                        )}
                        {waitFor > 0
                            ? `Try again in ${waitFor}s`
                            : "Continue with GitHub"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
};

export { GithubSignIn };
