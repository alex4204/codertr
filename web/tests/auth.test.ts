import { NextRequest } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";

import { signInWithGithubAction, signOutAction } from "@/app/(auth)/actions";
import { GET as githubCallback } from "@/app/auth/github/callback/route";
import { describeSignInError } from "@/lib/utils/auth/sign-in-errors";
import { contentSecurityPolicy } from "@/lib/utils/security/content-security-policy";
import { verifySession } from "@/services/auth/session";
import proxy from "@/proxy";

import { requestContext } from "./request-context";

// redirect() ends a server action or render by throwing; the tests see where
// it was going.
vi.mock("next/navigation", () => ({
    redirect: (url: string) => {
        throw new Error(`redirect:${url}`);
    },
}));

// A 43-character state, the length FastAPI issues.
const state = "s".repeat(43);

const respondWith = (response: Response) => {
    const fetch = vi.fn(() => Promise.resolve(response));
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const envelope = (data: unknown) =>
    Response.json({ success: true, data, error: null });

const failed = (code: string, message: string, status: number) =>
    Response.json(
        { success: false, data: null, error: { code, message } },
        { status },
    );

const lastRequest = (fetch: ReturnType<typeof respondWith>) =>
    fetch.mock.calls.at(-1) as unknown as [URL, RequestInit];

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("signInWithGithubAction", () => {
    const authorizationUrl =
        "https://github.com/login/oauth/authorize?client_id=x&state=y";

    test("relays the attempt cookie and goes to GitHub", async () => {
        const started = envelope({ authorization_url: authorizationUrl });
        started.headers.set(
            "set-cookie",
            "github_oauth=nonce; HttpOnly; Max-Age=300; Path=/; SameSite=lax",
        );
        const fetch = respondWith(started);
        await expect(signInWithGithubAction()).rejects.toThrow(
            `redirect:${authorizationUrl}`,
        );
        expect(requestContext.jar.get("github_oauth")).toBe("nonce");
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe("/auth/github/start");
        expect(init.method).toBe("POST");
    });

    test("forwards an existing session so FastAPI can rotate it", async () => {
        requestContext.jar.set("session_id", "old");
        const fetch = respondWith(
            envelope({ authorization_url: authorizationUrl }),
        );
        await expect(signInWithGithubAction()).rejects.toThrow("redirect:");
        expect(new Headers(lastRequest(fetch)[1].headers).get("Cookie")).toBe(
            "session_id=old",
        );
    });

    test("never follows a non-GitHub address", async () => {
        respondWith(envelope({ authorization_url: "https://evil.example/" }));
        await expect(signInWithGithubAction()).resolves.toEqual({
            message: "Sign-in couldn't start. Please try again.",
        });
    });

    test("passes on how long to wait when rate limited", async () => {
        const limited = failed(
            "rate_limited",
            "Too many sign-in attempts",
            429,
        );
        limited.headers.set("Retry-After", "30");
        respondWith(limited);
        await expect(signInWithGithubAction()).resolves.toEqual({
            message: "Too many sign-in attempts",
            retryAfter: 30,
        });
    });
});

describe("GitHub callback", () => {
    const callback = (query: string) =>
        githubCallback(
            new Request(`http://localhost:3000/auth/github/callback?${query}`),
        );

    // The page moves on with a meta refresh; this reads where to.
    const destination = async (response: Response) =>
        /url=([^"]+)"/.exec(await response.text())?.[1];

    test("signs in with the attempt cookie and continues to /reviews", async () => {
        requestContext.jar.set("github_oauth", "nonce");
        const signedIn = envelope({
            user: {
                id: "123e4567-e89b-42d3-a456-426614174000",
                github_login: "octo",
            },
            expires_at: "2026-12-27T00:00:00Z",
        });
        signedIn.headers.append(
            "set-cookie",
            // As Starlette deletes a cookie: an expiry in the past as well.
            'github_oauth=""; expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Max-Age=0; Path=/; SameSite=lax',
        );
        signedIn.headers.append(
            "set-cookie",
            "session_id=new; HttpOnly; Max-Age=86400; Path=/; SameSite=strict",
        );
        const fetch = respondWith(signedIn);

        const response = await callback(`code=abc&state=${state}`);

        expect(await destination(response)).toBe("/reviews");
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(response.headers.get("referrer-policy")).toBe("no-referrer");
        expect(requestContext.jar.get("session_id")).toBe("new");
        expect(requestContext.jar.has("github_oauth")).toBe(false);

        const [url, init] = lastRequest(fetch);
        const headers = new Headers(init.headers);
        expect(url.pathname).toBe("/auth/github/callback");
        expect(init.method).toBe("POST");
        expect(init.body).toBe(JSON.stringify({ state, code: "abc" }));
        expect(headers.get("Origin")).toBe("http://localhost:3000");
        expect(headers.get("X-Requested-With")).toBe("codertr-web");
        expect(headers.get("Cookie")).toBe("github_oauth=nonce");
    });

    test("relays a cancellation to FastAPI", async () => {
        const fetch = respondWith(
            failed("github_oauth_denied", "Sign-in was cancelled", 400),
        );
        const response = await callback(`error=access_denied&state=${state}`);
        expect(await destination(response)).toBe(
            "/login?error=github_oauth_denied",
        );
        expect(lastRequest(fetch)[1].body).toBe(
            JSON.stringify({ state, error: "access_denied" }),
        );
    });

    test("sends an unusable callback to sign-in without calling FastAPI", async () => {
        const fetch = respondWith(envelope({}));
        expect(await destination(await callback("code=abc"))).toBe(
            "/login?error=invalid_oauth_attempt",
        );
        expect(
            await destination(
                await callback(`error=redirect_uri_mismatch&state=${state}`),
            ),
        ).toBe("/login?error=github_oauth_failed");
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe("describeSignInError", () => {
    test("maps known codes to fixed messages, and anything else to a generic one", () => {
        expect(describeSignInError("github_oauth_denied")).toBe(
            "GitHub sign-in was cancelled.",
        );
        expect(describeSignInError("<script>")).toBe(
            "Sign-in didn't finish. Please try again.",
        );
        expect(describeSignInError(undefined)).toBeUndefined();
    });
});

describe("signOutAction", () => {
    test("clears the session cookie even when the API can't be reached", async () => {
        requestContext.jar.set("session_id", "abc");
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.reject(new TypeError("fetch failed"))),
        );
        await expect(signOutAction()).rejects.toThrow("redirect:/");
        expect(requestContext.jar.has("session_id")).toBe(false);
    });
});

describe("verifySession", () => {
    test("sends a missing or expired session to sign in", async () => {
        respondWith(
            failed("unauthenticated", "Please sign in to continue.", 401),
        );
        await expect(verifySession()).rejects.toThrow("redirect:/login");
    });

    test("lets an outage through, so the page shows its own error", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.reject(new TypeError("fetch failed"))),
        );
        await expect(verifySession()).resolves.toBeUndefined();
    });
});

describe("proxy", () => {
    const request = (path: string, cookie?: string) =>
        new NextRequest(`http://localhost:3000${path}`, {
            headers: cookie ? { cookie } : {},
        });

    test("sends visitors without a session to sign in", () => {
        const response = proxy(request("/reviews"));
        expect(response.headers.get("location")).toBe(
            "http://localhost:3000/login",
        );
    });

    test("lets visitors without a session open the public pages", () => {
        expect(proxy(request("/")).headers.get("location")).toBeNull();
        expect(proxy(request("/login")).headers.get("location")).toBeNull();
        expect(
            proxy(request("/auth/github/callback")).headers.get("location"),
        ).toBeNull();
    });

    test.each(["session_id=abc", "__Host-session_id=abc"])(
        "lets visitors with a session cookie through (%s)",
        (cookie) => {
            expect(
                proxy(request("/reviews", cookie)).headers.get("location"),
            ).toBeNull();
        },
    );

    test("ignores other cookies", () => {
        const response = proxy(request("/reviews", "github_oauth=abc"));
        expect(response.headers.get("location")).toBe(
            "http://localhost:3000/login",
        );
    });

    test("renders pages under a policy with a fresh nonce", () => {
        const policy = (response: Response) =>
            response.headers.get("Content-Security-Policy") ?? "";
        const first = proxy(request("/reviews", "session_id=abc"));
        const second = proxy(request("/reviews", "session_id=abc"));
        // NextResponse.next() hands the rewritten request headers to Next.js
        // as x-middleware-request-* headers on the response.
        const nonce = first.headers.get("x-middleware-request-x-nonce");

        expect(nonce).toBeTruthy();
        expect(policy(first)).toContain(`'nonce-${nonce}' 'strict-dynamic'`);
        expect(
            first.headers.get("x-middleware-request-content-security-policy"),
        ).toBe(policy(first));
        expect(policy(second)).not.toBe(policy(first));
        expect(policy(first)).toContain("frame-ancestors 'none'");
    });

    test("leaves API answers without a policy", () => {
        expect(
            proxy(request("/api/reviews")).headers.get(
                "Content-Security-Policy",
            ),
        ).toBeNull();
    });
});

describe("contentSecurityPolicy", () => {
    test("allows eval only in development", () => {
        expect(contentSecurityPolicy("n", true)).toContain(
            "script-src 'self' 'nonce-n' 'strict-dynamic' 'unsafe-eval';",
        );
        expect(contentSecurityPolicy("n", false)).not.toContain("unsafe-eval");
    });
});
