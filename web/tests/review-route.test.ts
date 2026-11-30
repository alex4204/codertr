import { NextRequest } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";

import { GET, POST } from "@/app/api/reviews/[id]/[...path]/route";

import { requestContext } from "./request-context";

const reviewId = "7d1f3c52-8a4e-4b9a-9f0e-2c6d5b8a1e33";
const appOrigin = "http://localhost:3000";

const respondWith = (response: Response) => {
    const fetch = vi.fn(() => Promise.resolve(response));
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const envelope = (data: unknown) =>
    Response.json({ success: true, data, error: null });

const failed = (code: string, status: number, headers?: HeadersInit) =>
    Response.json(
        { success: false, data: null, error: { code, message: "No." } },
        { status, headers },
    );

const lastRequest = (fetch: ReturnType<typeof respondWith>) =>
    fetch.mock.calls.at(-1) as unknown as [URL, RequestInit];

// The context Next.js passes a catch-all Route Handler.
const context = (path: string[], id = reviewId) => ({
    params: Promise.resolve({ id, path }),
});

const get = (path: string[], query = "", id?: string) =>
    GET(
        new NextRequest(
            `${appOrigin}/api/reviews/${id ?? reviewId}/${path.join("/")}${query}`,
        ),
        context(path, id),
    );

const post = (path: string[], body?: string, origin = appOrigin) => {
    requestContext.headers.set("origin", origin);
    return POST(
        new NextRequest(`${appOrigin}/api/reviews/${reviewId}/${path[0]}`, {
            method: "POST",
            headers: { origin },
            body,
        }),
        context(path),
    );
};

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("review Route Handler reads", () => {
    test("forwards an allowed read with its query", async () => {
        const fetch = respondWith(envelope({ file: { path: "a.ts" } }));
        const response = await get(["file"], "?path=src%2Fa.ts&side=before");
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({
            success: true,
            data: { file: { path: "a.ts" } },
            error: null,
        });
        const [url, init] = lastRequest(fetch);
        expect(url.pathname).toBe(`/reviews/${reviewId}/file`);
        expect(url.searchParams.get("path")).toBe("src/a.ts");
        expect(url.searchParams.get("side")).toBe("before");
        expect(init.method).toBeUndefined();
    });

    test("passes FastAPI's status and Retry-After on", async () => {
        respondWith(
            failed("github_rate_limited", 429, { "Retry-After": "30" }),
        );
        const response = await get(["search"], "?q=auth");
        expect(response.status).toBe(429);
        expect(response.headers.get("retry-after")).toBe("30");
        expect(await response.json()).toEqual({
            success: false,
            data: null,
            error: { code: "github_rate_limited", message: "No." },
        });
    });

    test.each([
        [["start"]],
        [["unknown"]],
        [["file", "extra"]],
        [["file"], "not-a-uuid"],
    ])("never forwards %j", async (path, id?: string) => {
        const fetch = respondWith(envelope({}));
        expect((await get(path, "", id)).status).toBe(404);
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe("review Route Handler writes", () => {
    test("forwards an allowed write from this app with its body", async () => {
        const fetch = respondWith(envelope({ reference: {} }));
        const body = JSON.stringify({
            path: "a.ts",
            side: "head",
            start_line: 1,
            end_line: 2,
        });
        const response = await post(["references"], body);
        expect(response.status).toBe(200);
        const [url, init] = lastRequest(fetch);
        const headers = new Headers(init.headers);
        expect(url.pathname).toBe(`/reviews/${reviewId}/references`);
        expect(init.method).toBe("POST");
        expect(init.body).toBe(body);
        expect(headers.get("Content-Type")).toBe("application/json");
        expect(headers.get("Origin")).toBe(appOrigin);
        expect(headers.get("X-Requested-With")).toBe("codertr-web");
    });

    test("sends an empty write without a body", async () => {
        const fetch = respondWith(envelope({ review: {} }));
        await post(["connected"]);
        const headers = new Headers(lastRequest(fetch)[1].headers);
        expect(lastRequest(fetch)[1].body).toBeUndefined();
        expect(headers.has("Content-Type")).toBe(false);
    });

    test("refuses writes from another origin", async () => {
        const fetch = respondWith(envelope({}));
        const response = await post(["start"], undefined, "https://evil.test");
        expect(response.status).toBe(403);
        expect(fetch).not.toHaveBeenCalled();
    });

    test("never forwards a read endpoint as a write", async () => {
        const fetch = respondWith(envelope({}));
        expect((await post(["file"])).status).toBe(404);
        expect(fetch).not.toHaveBeenCalled();
    });
});
