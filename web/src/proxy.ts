import { type NextRequest, NextResponse } from "next/server";

import { sessionCookieNames } from "@/lib/utils/auth/session-cookie";
import {
    contentSecurityPolicy,
    newNonce,
    nonceHeader,
} from "@/lib/utils/security/content-security-policy";

// Pages anyone can open. Everything else needs a signed-in user. GitHub's
// callback arrives before there is a session.
const publicPaths = new Set(["/", "/login", "/auth/github/callback"]);

// The browser's fetches to /api/… get FastAPI's own `unauthenticated` answer
// instead of a redirect to an HTML page they can't use.
const isApiPath = (pathname: string) => pathname.startsWith("/api/");

// Renders a page under a Content-Security-Policy with a fresh nonce. Next.js
// reads the nonce from the request's policy and adds it to its scripts; the
// root layout reads it from the nonce header.
const withPolicy = (request: NextRequest) => {
    const nonce = newNonce();
    const policy = contentSecurityPolicy(
        nonce,
        process.env.NODE_ENV === "development",
    );
    const headers = new Headers(request.headers);
    headers.set(nonceHeader, nonce);
    headers.set("Content-Security-Policy", policy);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", policy);
    return response;
};

// Sends visitors without a session cookie to the sign-in page. This only
// checks that the cookie exists (cheap, optimistic: the proxy also runs for
// prefetches). Pages that need an account verify the session with FastAPI
// (services/auth/session.ts), and FastAPI checks it again on every API call.
// API answers are JSON, so they pass through without a policy.
const proxy = (request: NextRequest) => {
    if (isApiPath(request.nextUrl.pathname)) {
        return NextResponse.next();
    }
    return sessionCookieNames.some((name) => request.cookies.has(name)) ||
        publicPaths.has(request.nextUrl.pathname)
        ? withPolicy(request)
        : NextResponse.redirect(new URL("/login", request.url));
};

// Matcher values must be literals. This regex runs the proxy on every path
// except those starting with _next/static or _next/image, or containing a dot
// (static files such as favicon.ico).
// Next.js only recognises `config` when it is exported inline, so this is the
// one export that cannot go at the end of the file.
// eslint-disable-next-line no-restricted-syntax
export const config = {
    matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};

// A framework file: Next.js takes the proxy as the default export.
export default proxy;
