import { afterEach, describe, expect, test, vi } from "vitest";

import { reviewClient } from "@/lib/utils/reviews/review-client";
import { reviewReads } from "@/lib/utils/reviews/review-reads";
import { resolveLayout } from "@/lib/utils/reviews/room-layouts";
import { diffSelection } from "@/lib/utils/viewer/diff-rows";
import {
    describeRange,
    documentKey,
    normaliseRange,
} from "@/lib/utils/viewer/line-range";
import { parseDiff } from "@/lib/utils/viewer/parse-diff";
import { parentFolders, withParentsOpen } from "@/lib/utils/viewer/tree-order";
import {
    initialViewerState,
    reduceViewer,
} from "@/lib/utils/viewer/viewer-state";

const reviewId = "7d1f3c52-8a4e-4b9a-9f0e-2c6d5b8a1e33";

const envelope = (data: unknown) =>
    Response.json({ success: true, data, error: null });

const failed = (code: string, status: number, headers?: HeadersInit) =>
    Response.json(
        { success: false, data: null, error: { code, message: "No." } },
        { status, headers },
    );

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("parseDiff", () => {
    const patch = [
        "@@ -1,3 +1,4 @@ const a",
        " one",
        "-two",
        "+two!",
        "+three",
        " four",
        "\\ No newline at end of file",
        "@@ -10,2 +11,2 @@",
        " ten",
        "",
    ].join("\n");

    test("numbers each side as it reads", () => {
        expect(parseDiff(patch)).toEqual([
            { kind: "hunk", text: "@@ -1,3 +1,4 @@ const a" },
            { kind: "context", text: "one", oldLine: 1, newLine: 1 },
            { kind: "removed", text: "two", oldLine: 2 },
            { kind: "added", text: "two!", newLine: 2 },
            { kind: "added", text: "three", newLine: 3 },
            { kind: "context", text: "four", oldLine: 3, newLine: 4 },
            { kind: "hunk", text: "@@ -10,2 +11,2 @@" },
            { kind: "context", text: "ten", oldLine: 10, newLine: 11 },
        ]);
    });

    test("reads hunk headers without counts", () => {
        expect(parseDiff("@@ -5 +7 @@\n+x")).toEqual([
            { kind: "hunk", text: "@@ -5 +7 @@" },
            { kind: "added", text: "x", newLine: 7 },
        ]);
    });

    test("ignores text with no hunks", () => {
        expect(parseDiff("Binary files differ")).toEqual([]);
    });
});

describe("line ranges", () => {
    test("orders a range and rejects unusable ones", () => {
        expect(normaliseRange(9, 3)).toEqual({ start: 3, end: 9 });
        expect(normaliseRange(0, 3)).toBeNull();
        expect(normaliseRange(1.5, 3)).toBeNull();
    });

    test("describes one line or several", () => {
        expect(describeRange({ start: 4, end: 4 })).toBe("line 4");
        expect(describeRange({ start: 4, end: 9 })).toBe("lines 4–9");
    });

    test("keys the same path separately by side and kind", () => {
        const keys = new Set([
            documentKey({ kind: "file", path: "a.ts", side: "head" }),
            documentKey({ kind: "file", path: "a.ts", side: "before" }),
            documentKey({ kind: "diff", path: "a.ts" }),
        ]);
        expect(keys.size).toBe(3);
    });

    test("a diff selection with head rows uses head lines", () => {
        expect(
            diffSelection([
                { kind: "removed", text: "", oldLine: 2 },
                { kind: "added", text: "", newLine: 2 },
                { kind: "context", text: "", oldLine: 3, newLine: 3 },
            ]),
        ).toEqual({ side: "head", range: { start: 2, end: 3 } });
    });

    test("a diff selection of removed rows uses before lines", () => {
        expect(
            diffSelection([
                { kind: "removed", text: "", oldLine: 7 },
                { kind: "removed", text: "", oldLine: 8 },
            ]),
        ).toEqual({ side: "before", range: { start: 7, end: 8 } });
    });

    test("a diff selection of only headers is nothing", () => {
        expect(diffSelection([{ kind: "hunk", text: "@@" }])).toBeNull();
    });
});

describe("reviewClient", () => {
    test("reads through the review Route Handler with its query", async () => {
        const fetch = vi.fn(() => Promise.resolve(envelope({ file: {} })));
        vi.stubGlobal("fetch", fetch);
        await reviewClient(reviewId).file("src/a b.ts", "before");
        const [url, init] = fetch.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        expect(url).toBe(
            `/api/reviews/${reviewId}/file?path=src%2Fa+b.ts&side=before`,
        );
        expect(init.method).toBeUndefined();
    });

    test("writes JSON, and sends no body when there is none", async () => {
        const fetch = vi.fn(() => Promise.resolve(envelope({})));
        vi.stubGlobal("fetch", fetch);
        const client = reviewClient(reviewId);
        await client.reference({
            path: "a.ts",
            side: "head",
            start_line: 1,
            end_line: 2,
        });
        await client.connected();
        const [, withBody] = fetch.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        const [, empty] = fetch.mock.calls[1] as unknown as [
            string,
            RequestInit,
        ];
        expect(withBody.method).toBe("POST");
        expect(JSON.parse(String(withBody.body))).toEqual({
            path: "a.ts",
            side: "head",
            start_line: 1,
            end_line: 2,
        });
        expect(empty.body).toBeUndefined();
    });

    test("keeps Retry-After and never throws", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(() =>
                Promise.resolve(
                    failed("github_rate_limited", 429, { "Retry-After": "20" }),
                ),
            ),
        );
        expect(await reviewClient(reviewId).search("auth")).toMatchObject({
            success: false,
            error: { code: "github_rate_limited", retryAfter: 20 },
        });
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.reject(new TypeError("offline"))),
        );
        expect(await reviewClient(reviewId).changes()).toMatchObject({
            success: false,
            error: { code: "network_error" },
        });
    });
});

describe("reviewReads", () => {
    test("reads each pinned file once", async () => {
        const fetch = vi.fn(() => Promise.resolve(envelope({ file: {} })));
        vi.stubGlobal("fetch", fetch);
        const reads = reviewReads(reviewClient(reviewId));
        await Promise.all([reads.file("a.ts"), reads.file("a.ts")]);
        await reads.file("a.ts", "before");
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    test("tries a failed read again", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(failed("github_unavailable", 503))
            .mockResolvedValueOnce(envelope({ changes: [], truncated: false }));
        vi.stubGlobal("fetch", fetch);
        const reads = reviewReads(reviewClient(reviewId));
        expect((await reads.changes()).success).toBe(false);
        expect((await reads.changes()).success).toBe(true);
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    test("never keeps searches", async () => {
        const fetch = vi.fn(() => Promise.resolve(envelope({ matches: [] })));
        vi.stubGlobal("fetch", fetch);
        const reads = reviewReads(reviewClient(reviewId));
        await reads.search("auth");
        await reads.search("auth");
        expect(fetch).toHaveBeenCalledTimes(2);
    });
});

describe("viewer state", () => {
    const file = { kind: "file", path: "a.ts", side: "head" } as const;
    const diff = { kind: "diff", path: "b.ts" } as const;
    const range = { start: 1, end: 2 };

    test("opens a document once and keeps the highlight it brings", () => {
        const opened = [
            { type: "open", document: file },
            { type: "open", document: diff },
            {
                type: "open",
                document: file,
                highlight: {
                    documentKey: documentKey(file),
                    path: "a.ts",
                    side: "head",
                    range,
                },
            },
        ] as const;
        const state = opened.reduce(reduceViewer, initialViewerState);
        expect(state.documents).toEqual([file, diff]);
        expect(state.activeKey).toBe(documentKey(file));
        expect(state.highlight?.range).toEqual(range);
    });

    test("reveals read lines without highlighting them", () => {
        const highlight = {
            documentKey: documentKey(file),
            path: "a.ts",
            side: "head",
            range,
        } as const;
        const read = {
            documentKey: documentKey(diff),
            path: "b.ts",
            side: "head",
            range: { start: 7, end: 9 },
        } as const;
        const state = [
            { type: "open", document: file, highlight },
            { type: "open", document: diff, reveal: read },
        ] as const;
        const revealed = state.reduce(reduceViewer, initialViewerState);
        expect(revealed.highlight).toEqual(highlight);
        expect(revealed.reveal).toEqual(read);
        // Opening a document without lines doesn't scroll it.
        expect(
            reduceViewer(revealed, { type: "open", document: file }).reveal,
        ).toBeNull();
    });

    test("closing the active tab moves to its neighbour and forgets its lines", () => {
        const lines = {
            documentKey: documentKey(diff),
            path: "b.ts",
            side: "head",
            range,
        } as const;
        const state = [
            { type: "open", document: file },
            { type: "open", document: diff, highlight: lines },
            { type: "select", selection: lines },
            { type: "close", key: documentKey(diff) },
        ] as const;
        const closed = state.reduce(reduceViewer, initialViewerState);
        expect(closed.activeKey).toBe(documentKey(file));
        expect(closed.highlight).toBeNull();
        expect(closed.reveal).toBeNull();
        expect(closed.selection).toBeNull();
    });
});

describe("resolveLayout", () => {
    const at = (live: boolean, codeActive: boolean, hasOpenCode: boolean) =>
        resolveLayout("auto", { live, codeActive, hasOpenCode });

    test("follows the reviewer automatically", () => {
        expect(at(false, false, false)).toBe("side");
        expect(at(true, false, false)).toBe("call");
        expect(at(true, true, false)).toBe("code");
        expect(at(true, false, true)).toBe("side");
    });

    test("a chosen layout always wins", () => {
        expect(
            resolveLayout("call", {
                live: true,
                codeActive: true,
                hasOpenCode: true,
            }),
        ).toBe("call");
    });
});

describe("file tree", () => {
    test("opens the folders that hold a file, keeping those already open", () => {
        expect(parentFolders("src/lib/a.ts")).toEqual(["src", "src/lib"]);
        expect(parentFolders("README.md")).toEqual([]);
        expect(withParentsOpen(["docs", "src"], "src/lib/a.ts")).toEqual([
            "docs",
            "src",
            "src/lib",
        ]);
    });
});
