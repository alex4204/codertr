"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { sessionCookieNames } from "@/lib/utils/auth/session-cookie";
import { signOut, startGithubSignIn } from "@/services/auth/auth";

// A message to show when sign-in couldn't start, with how long to wait when
// rate limited (`retryAfter`, seconds from the API).
type SignInState = { message?: string; retryAfter?: number } | null;

// Asks FastAPI for the GitHub page, then sends the visitor there. apiFetch
// relays the attempt cookie FastAPI set. Only a GitHub address is followed,
// so a bad response can't turn this into a redirect anywhere else.
const signInWithGithubAction = async (): Promise<SignInState> => {
    const result = await startGithubSignIn();
    if (!result.success)
        return {
            message: result.error.message,
            retryAfter: result.error.retryAfter,
        };

    const target = URL.parse(result.data.authorization_url);
    if (target?.origin !== "https://github.com")
        return { message: "Sign-in couldn't start. Please try again." };

    redirect(target.href);
};

// Ends the session in FastAPI (which clears the cookie), then clears it here
// too in case FastAPI couldn't be reached, and goes home. The cookie change
// re-renders the layouts, so the navigation drops the signed-in controls.
const signOutAction = async () => {
    await signOut();
    const store = await cookies();
    sessionCookieNames.forEach((name) => store.delete(name));
    redirect("/");
};

export { signInWithGithubAction, signOutAction, type SignInState };
