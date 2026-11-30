import { type NextRequest, NextResponse } from "next/server";

import { sessionCookieNames } from "@/lib/utils/auth/session-cookie";

// Pages anyone can open. Everything else needs a signed-in user. GitHub's
// callback arrives before there is a session.
const publicPaths = new Set(["/", "/login", "/auth/github/callback"]);

// The browser's fetches to /api/… get FastAPI's own `unauthenticated` answer
// instead of a redirect to an HTML page they can't use.
const isApiPath = (pathname: string) => pathname.startsWith("/api/");

// Sends visitors without a session cookie to the sign-in page. This only
// checks that the cookie exists (cheap, optimistic: the proxy also runs for
// prefetches). Pages that need an account verify the session with FastAPI
// (services/auth/session.ts), and FastAPI checks it again on every API call.
const proxy = (request: NextRequest) =>
    sessionCookieNames.some((name) => request.cookies.has(name)) ||
    publicPaths.has(request.nextUrl.pathname) ||
    isApiPath(request.nextUrl.pathname)
        ? NextResponse.next()
        : NextResponse.redirect(new URL("/login", request.url));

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
