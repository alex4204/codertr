import "server-only";

import { cookies, headers as requestHeaders } from "next/headers";
import { NextResponse } from "next/server";

import type { ApiResponse } from "@/lib/types/api";
import { forwardedCookieNames } from "@/lib/utils/auth/session-cookie";

// Where Next.js reaches FastAPI. Only the Next.js server calls it: the browser
// talks to Next.js, which forwards the visitor's session cookie, so this is a
// server-side address (no NEXT_PUBLIC_) and cookie domains don't apply to it.
const baseUrl = process.env.API_BASE_URL || "http://127.0.0.1:8080";

// FastAPI accepts browser mutations only from its allowlisted origin, with
// this fixed marker header.
const requestedWith = "codertr-web";

// FastAPI couldn't be reached or answered with something that isn't the
// envelope: a bad gateway, from the browser's point of view.
const failure = (code: string, message: string): ApiResponse<never> => ({
    success: false,
    data: null,
    error: { code, message, status: 502 },
});

// The visitor's IP, for FastAPI's per-visitor limits: FastAPI only sees this
// server's address otherwise. Next.js fills X-Forwarded-For with the socket
// address when a request arrives without one, and a reverse proxy appends the
// address it saw. Only the last entry comes from something we run; earlier
// ones are whatever the visitor sent.
const visitorIp = (incoming: Headers) =>
    incoming.get("x-forwarded-for")?.split(",").at(-1)?.trim() || undefined;

// The headers FastAPI needs to treat this call as the visitor's own: their
// session and sign-in attempt cookies (and nothing else from their cookie
// jar), their IP, and for mutations the browser's Origin plus the marker.
// Server actions only run after Next.js has checked that Origin against the
// host, so it is forwarded as it came.
const visitorHeaders = async (method: string) => {
    const [store, incoming] = await Promise.all([cookies(), requestHeaders()]);
    const forwarded = forwardedCookieNames
        .map((name) => store.get(name))
        .filter((cookie) => cookie !== undefined)
        .map(({ name, value }) => `${name}=${value}`)
        .join("; ");
    const origin = incoming.get("origin");
    const ip = visitorIp(incoming);
    const mutation = !["GET", "HEAD"].includes(method);
    return [
        ...(forwarded ? [["Cookie", forwarded]] : []),
        ...(ip ? [["X-Forwarded-For", ip]] : []),
        ...(mutation && origin ? [["Origin", origin]] : []),
        ...(mutation ? [["X-Requested-With", requestedWith]] : []),
    ] as [string, string][];
};

// Copies cookies FastAPI sets or clears onto the browser's response, with
// FastAPI's own attributes. Only the sign-in and sign-out calls do this (they
// opt in with `relayCookies`): Next.js only allows writing cookies from server
// actions and route handlers, and throws if a page render tries.
const relayCookies = async (response: Response) => {
    const relayed = new NextResponse(null, { headers: response.headers })
        .cookies;
    const toRelay = relayed.getAll();
    if (toRelay.length === 0) return;
    const store = await cookies();
    toRelay.forEach((cookie) => store.set(cookie));
};

// Thin fetch for FastAPI. It never throws: it always resolves to the
// {success, data, error} envelope, with network failures and malformed
// responses reported in that same shape. The caller decides how to show a
// failure: an inline alert on a page, or a message from a server action. All
// fetch options (method, cache, headers, signal) pass through; `query` builds
// the search string, `json` sends a JSON body, and `relayCookies` copies
// cookies FastAPI sets back to the browser (sign-in and sign-out only).
const apiFetch = async <T>(
    path: string,
    {
        query,
        json,
        relayCookies: relay = false,
        ...init
    }: RequestInit & {
        query?: URLSearchParams;
        json?: unknown;
        relayCookies?: boolean;
    } = {},
): Promise<ApiResponse<T>> => {
    const url = new URL(path, baseUrl);
    if (query) url.search = query.toString();

    // Headers accepts plain objects, arrays and Headers instances alike.
    const method = (init.method ?? "GET").toUpperCase();
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (json !== undefined) headers.set("Content-Type", "application/json");
    // An Origin the caller set (the GitHub callback, where the browser sent
    // none) wins over the incoming one.
    (await visitorHeaders(method))
        .filter(([name]) => name !== "Origin" || !headers.has("Origin"))
        .forEach(([name, value]) => headers.set(name, value));

    const response = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
        ...init,
        headers,
        body: json === undefined ? init.body : JSON.stringify(json),
    }).catch(() => null);
    if (!response)
        return failure(
            "network_error",
            "We couldn't reach the service. Please try again.",
        );

    if (relay) await relayCookies(response);
    const body: ApiResponse<T> | null = await response.json().catch(() => null);
    // A failure keeps its HTTP status, and a rate-limited (429) response says
    // how long to wait in its Retry-After header, in seconds; both are added to
    // the error so callers can pass the status on or count down.
    const retryAfter = Number(response.headers.get("retry-after"));
    return typeof body?.success === "boolean"
        ? body.success
            ? body
            : {
                  ...body,
                  error: {
                      ...body.error,
                      status: response.status,
                      ...(retryAfter > 0 && { retryAfter }),
                  },
              }
        : failure(
              "invalid_response",
              "The service returned an unexpected response. Please try again.",
          );
};

export { apiFetch };
