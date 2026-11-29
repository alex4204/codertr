// Why a GitHub sign-in didn't finish, keyed by FastAPI's error code. The
// callback sends the visitor to /login?error=<code>, and only these fixed
// messages are shown, so nothing from the URL is echoed onto the page.
const signInErrors: Record<string, string> = {
    github_oauth_denied: "GitHub sign-in was cancelled.",
    invalid_oauth_attempt: "That sign-in attempt expired. Please try again.",
    github_oauth_failed: "GitHub couldn't sign you in. Please try again.",
    github_reauthorization_required:
        "GitHub needs you to sign in again to keep reading repositories.",
    rate_limited: "Too many sign-in attempts. Please wait and try again.",
};

const fallbackSignInError = "Sign-in didn't finish. Please try again.";

const describeSignInError = (code: string | undefined) =>
    code ? (signInErrors[code] ?? fallbackSignInError) : undefined;

export { describeSignInError };
