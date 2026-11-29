import { githubCallbackSchema } from "@/lib/types/auth";
import { completeGithubSignIn } from "@/services/auth/auth";

// The app's own origin, sent to FastAPI as the callback's Origin. It must be
// one of FastAPI's CORS_ORIGINS.
const appOrigin = process.env.APP_ORIGIN || "http://localhost:3000";

// GitHub sends the visitor here after they approve or cancel. A redirect would
// keep this a cross-site navigation, and the browser would then hold back the
// new SameSite=Strict session cookie on /reviews and bounce to sign-in. So
// this returns a small page on the app's origin that moves on by itself. The
// destination is fixed: /reviews, or /login with a known error code. Not
// cached, and sent with no referrer so the code and state never leave in one.
const continueTo = (path: string) =>
    new Response(
        `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${path}"><title>Signing in</title></head><body><p><a href="${path}">Continue</a></p></body></html>`,
        {
            headers: {
                "Content-Type": "text/html; charset=utf-8",
                "Cache-Control": "no-store",
                "Referrer-Policy": "no-referrer",
            },
        },
    );

const failedWith = (code: string) =>
    continueTo(`/login?error=${encodeURIComponent(code)}`);

// GitHub's query goes to FastAPI as JSON (with the attempt cookie, forwarded
// by apiFetch, whose cookies FastAPI's reply sets or clears). Anything other
// than an approval or a cancellation never reaches FastAPI. The query is
// never logged.
const GET = async (request: Request) => {
    const query = Object.fromEntries(new URL(request.url).searchParams);
    const callback = githubCallbackSchema.safeParse(
        "error" in query
            ? { state: query.state, error: query.error }
            : { state: query.state, code: query.code },
    );
    if (!callback.success)
        return failedWith(
            query.error ? "github_oauth_failed" : "invalid_oauth_attempt",
        );

    const result = await completeGithubSignIn(appOrigin, callback.data);
    return result.success
        ? continueTo("/reviews")
        : failedWith(result.error.code);
};

export { GET };
