import { afterEach, describe, expect, test, vi } from "vitest";

import { apiFetch } from "@/services/api/api";

import { requestContext } from "./request-context";

const respondWith = (response: Response) => {
    const fetch = vi.fn(() => Promise.resolve(response));
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const envelope = (data: unknown, status = 200) =>
    Response.json({ success: true, data, error: null }, { status });

const lastRequest = (fetch: ReturnType<typeof respondWith>) =>
    fetch.mock.calls.at(-1) as unknown as [URL, RequestInit];

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("apiFetch", () => {
    test("returns the success envelope", async () => {
        respondWith(envelope({ reviews: [] }));
        await expect(apiFetch("/reviews")).resolves.toEqual({
            success: true,
            data: { reviews: [] },
            error: null,
        });
    });

    test("returns the API's error envelope with its status, without throwing", async () => {
        const error = {
            code: "review_not_found",
            message: "Review not found.",
        };
        respondWith(
            Response.json(
                { success: false, data: null, error },
                { status: 404 },
            ),
        );
        await expect(apiFetch("/reviews")).resolves.toEqual({
            success: false,
            data: null,
            error: { ...error, status: 404 },
        });
    });

    test("adds Retry-After seconds to the error, and only when valid", async () => {
        const error = { code: "rate_limited", message: "Too many requests" };
        const limited = (retryAfter: string) =>
            Response.json(
                { success: false, data: null, error },
                { status: 429, headers: { "Retry-After": retryAfter } },
            );
        respondWith(limited("60"));
        expect(await apiFetch("/auth/github/start")).toMatchObject({
            error: { ...error, retryAfter: 60 },
        });
        respondWith(limited("soon"));
        expect((await apiFetch("/auth/github/start")).error).toEqual({
            ...error,
            status: 429,
        });
    });

    test("reports network failures in the same shape", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.reject(new TypeError("fetch failed"))),
        );
        const result = await apiFetch("/reviews");
        expect(result).toMatchObject({
            success: false,
            data: null,
            error: { code: "network_error" },
        });
        expect(JSON.stringify(result)).not.toMatch(/fetch failed/);
    });

    test("reports non-envelope responses as invalid_response", async () => {
        respondWith(new Response("<html>Bad gateway</html>", { status: 502 }));
        expect(await apiFetch("/reviews")).toMatchObject({
            success: false,
            error: { code: "invalid_response" },
        });
        respondWith(Response.json({ detail: "Not Found" }, { status: 404 }));
        expect(await apiFetch("/reviews")).toMatchObject({
            success: false,
            error: { code: "invalid_response" },
        });
    });

    test("sends JSON bodies for mutations", async () => {
        const fetch = respondWith(envelope({ review: {} }, 201));
        await apiFetch("/reviews", {
            method: "POST",
            json: { mode: "repo" },
        });
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe("/reviews");
        expect(init.method).toBe("POST");
        expect(init.body).toBe('{"mode":"repo"}');
        expect(new Headers(init.headers).get("Content-Type")).toBe(
            "application/json",
        );
    });

    test("passes fetch options through and lets callers override the signal", async () => {
        const fetch = respondWith(envelope({}));
        const controller = new AbortController();
        await apiFetch("/reviews", {
            cache: "no-store",
            headers: { "X-Trace": "1" },
            signal: controller.signal,
        });
        const [, init] = lastRequest(fetch);
        expect(init.cache).toBe("no-store");
        expect(init.signal).toBe(controller.signal);
        const headers = new Headers(init.headers);
        expect(headers.get("Accept")).toBe("application/json");
        expect(headers.get("X-Trace")).toBe("1");
    });

    test("applies a default timeout signal", async () => {
        const fetch = respondWith(envelope({}));
        await apiFetch("/reviews");
        expect(lastRequest(fetch)[1].signal).toBeInstanceOf(AbortSignal);
    });

    test("forwards only the session cookie, without mutation headers on reads", async () => {
        requestContext.jar.set("session_id", "abc");
        requestContext.jar.set("other_cookie", "secret");
        requestContext.headers.set("origin", "http://localhost:3000");
        const fetch = respondWith(envelope({}));
        await apiFetch("/reviews");
        const headers = new Headers(lastRequest(fetch)[1].headers);
        expect(headers.get("Cookie")).toBe("session_id=abc");
        expect(headers.get("Origin")).toBeNull();
        expect(headers.get("X-Requested-With")).toBeNull();
    });

    test("forwards the visitor's IP, trusting only the last hop", async () => {
        requestContext.headers.set("x-forwarded-for", "6.6.6.6, 203.0.113.7");
        const fetch = respondWith(envelope({}));
        await apiFetch("/reviews");
        expect(
            new Headers(lastRequest(fetch)[1].headers).get("X-Forwarded-For"),
        ).toBe("203.0.113.7");
    });

    test("sends no X-Forwarded-For when the visitor's IP is unknown", async () => {
        const fetch = respondWith(envelope({}));
        await apiFetch("/reviews");
        expect(
            new Headers(lastRequest(fetch)[1].headers).has("X-Forwarded-For"),
        ).toBe(false);
    });

    test("sends no Cookie header without a session", async () => {
        const fetch = respondWith(envelope({}));
        await apiFetch("/reviews");
        expect(new Headers(lastRequest(fetch)[1].headers).has("Cookie")).toBe(
            false,
        );
    });

    test("adds the browser's Origin and the marker to mutations", async () => {
        requestContext.headers.set("origin", "http://localhost:3000");
        const fetch = respondWith(envelope({}));
        await apiFetch("/auth/logout", { method: "POST" });
        const headers = new Headers(lastRequest(fetch)[1].headers);
        expect(headers.get("Origin")).toBe("http://localhost:3000");
        expect(headers.get("X-Requested-With")).toBe("codertr-web");
    });

    test("relays cookies FastAPI sets and clears when asked to", async () => {
        const signedIn = envelope({});
        signedIn.headers.append(
            "set-cookie",
            "session_id=new; HttpOnly; Max-Age=86400; Path=/; SameSite=strict",
        );
        respondWith(signedIn);
        await apiFetch("/auth/github/callback", {
            method: "POST",
            json: {},
            relayCookies: true,
        });
        expect(requestContext.jar.get("session_id")).toBe("new");

        const signedOut = envelope({});
        signedOut.headers.append(
            "set-cookie",
            'session_id=""; expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Max-Age=0; Path=/; SameSite=strict',
        );
        respondWith(signedOut);
        await apiFetch("/auth/logout", { method: "POST", relayCookies: true });
        expect(requestContext.jar.has("session_id")).toBe(false);
    });

    // A page render can't set cookies; Next.js would throw.
    test("leaves cookies alone otherwise", async () => {
        const read = envelope({});
        read.headers.append("set-cookie", "session_id=new; Path=/");
        respondWith(read);
        await apiFetch("/reviews");
        expect(requestContext.jar.has("session_id")).toBe(false);
    });
});
