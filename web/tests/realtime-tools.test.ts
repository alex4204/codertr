import type { RealtimeItem } from "@openai/agents-realtime";
import { describe, expect, test, vi } from "vitest";

import type { ApiResponse } from "@/lib/types/api";
import type {
    ReviewFile,
    ReviewReads,
    TranscriptTurn,
} from "@/lib/types/reviews";
import { selectionNote } from "@/lib/utils/realtime/call-messages";
import { reviewToolHandlers } from "@/lib/utils/realtime/review-tools";
import {
    formatFileLines,
    formatTree,
    toolError,
} from "@/lib/utils/realtime/tool-text";
import {
    boundTranscript,
    captionLines,
    transcriptTurns,
} from "@/lib/utils/realtime/transcript";

const ok = <T>(data: T): Promise<ApiResponse<T>> =>
    Promise.resolve({ success: true, data, error: null });

const fail = (code: string, message = "No."): Promise<ApiResponse<never>> =>
    Promise.resolve({ success: false, data: null, error: { code, message } });

const file = (content: string, path = "src/a.ts"): ReviewFile => ({
    path,
    size: content.length,
    language: "ts",
    content,
    truncated: false,
    html_url: `https://github.com/acme/api/blob/sha/${path}`,
});

const tenLines = Array.from({ length: 10 }, (_, i) => `line ${i + 1}`).join(
    "\n",
);

// A review's reads with a file, a change list and one diff, for the handlers.
const fakeReads = (overrides: Partial<ReviewReads> = {}): ReviewReads => ({
    tree: () =>
        ok({
            entries: [
                { path: "src", type: "dir", size: null },
                { path: "README.md", type: "file", size: 120 },
            ],
            truncated: true,
        }),
    file: (path) =>
        path === "src/a.ts"
            ? ok({ file: file(tenLines) })
            : fail("path_not_found"),
    changes: () =>
        ok({
            changes: [
                {
                    path: "src/a.ts",
                    previous_path: null,
                    status: "modified",
                    additions: 1,
                    deletions: 1,
                },
            ],
            truncated: false,
        }),
    diff: () =>
        ok({
            change: {
                path: "src/a.ts",
                previous_path: null,
                status: "modified",
                additions: 1,
                deletions: 1,
            },
            patch: "@@ -2,2 +2,2 @@\n-line two\n+line 2\n line 3",
            patch_status: "available" as const,
        }),
    search: () => ok({ matches: [] }),
    ...overrides,
});

const handlersFor = (
    mode: "repo" | "branch" | "pull_request",
    reads = fakeReads(),
    reference = vi.fn(() =>
        ok({
            reference: {
                path: "src/a.ts",
                side: "head" as const,
                start_line: 2,
                end_line: 3,
                commit_sha: "sha",
                html_url: "u",
            },
        }),
    ),
) => {
    const open = vi.fn();
    const reveal = vi.fn();
    const onEndRequested = vi.fn();
    const handlers = reviewToolHandlers({
        mode,
        reads,
        client: { reference },
        open,
        reveal,
        onEndRequested,
    });
    return { handlers, open, reveal, reference, onEndRequested };
};

describe("tool text", () => {
    test("lists folders with a slash and files with their size", () => {
        expect(
            formatTree("", {
                entries: [
                    { path: "src", type: "dir", size: null },
                    { path: "a.ts", type: "file", size: 9 },
                ],
                truncated: true,
            }),
        ).toBe(
            "src/\na.ts  9 bytes\n(This folder has more entries than are listed.)",
        );
    });

    test("numbers file lines and stops at 300 per read", () => {
        const long = file(
            Array.from({ length: 400 }, (_, i) => `x${i + 1}`).join("\n"),
        );
        const text = formatFileLines(long);
        const lines = text.split("\n");
        expect(lines[0]).toBe("The file has 400 lines. Lines 1–300:");
        expect(lines[1]).toBe("1: x1");
        expect(lines.at(-1)).toBe(
            "(Stopped at line 300. Read on from line 301.)",
        );
        expect(formatFileLines(long, 399)).toContain("400: x400");
        expect(formatFileLines(long, 500)).toBe("The file has 400 lines.");
    });

    test("says errors as sentences", () => {
        expect(toolError({ code: "path_not_found", message: "x" })).toBe(
            "That path doesn't exist at this commit.",
        );
        expect(
            toolError({
                code: "github_rate_limited",
                message: "x",
                retryAfter: 30,
            }),
        ).toContain("Try again in 30 seconds.");
        expect(toolError({ code: "something_new", message: "Raw." })).toBe(
            "Raw.",
        );
    });
});

describe("reviewer tools", () => {
    test("list_files trims slashes and lists the folder", async () => {
        const tree = vi.fn(() => ok({ entries: [], truncated: false }));
        const { handlers } = handlersFor("repo", fakeReads({ tree }));
        expect(await handlers.list_files({ path: "/src/" })).toBe(
            "src is empty.",
        );
        expect(tree).toHaveBeenCalledWith("src");
    });

    test("read_file explains a missing file instead of throwing", async () => {
        const { handlers, reveal } = handlersFor("repo");
        expect(await handlers.read_file({ path: "nope.ts" })).toBe(
            "That path doesn't exist at this commit.",
        );
        expect(await handlers.read_file({})).toBe(
            "This tool needs a file path.",
        );
        expect(reveal).not.toHaveBeenCalled();
    });

    test("read_file and read_diff reveal what the reviewer reads, unhighlighted", async () => {
        const { handlers, open, reveal } = handlersFor("pull_request");
        await handlers.read_file({ path: "src/a.ts" });
        expect(reveal).toHaveBeenLastCalledWith(
            { kind: "file", path: "src/a.ts", side: "head" },
            undefined,
        );
        await handlers.read_file({
            path: "src/a.ts",
            start_line: 8,
            end_line: 4,
        });
        expect(reveal).toHaveBeenLastCalledWith(
            { kind: "file", path: "src/a.ts", side: "head" },
            { start: 4, end: 8 },
        );
        await handlers.read_diff({ path: "src/a.ts" });
        expect(reveal).toHaveBeenLastCalledWith({
            kind: "diff",
            path: "src/a.ts",
        });
        expect(open).not.toHaveBeenCalled();
    });

    test("show_code opens the file in a whole-repo review and records the reference", async () => {
        const { handlers, open, reference } = handlersFor("repo");
        expect(
            await handlers.show_code({
                path: "src/a.ts",
                start_line: 3,
                end_line: 2,
            }),
        ).toBe("shown");
        expect(open).toHaveBeenCalledWith(
            { kind: "file", path: "src/a.ts", side: "head" },
            { start: 2, end: 3 },
            "head",
        );
        expect(reference).toHaveBeenCalledWith({
            path: "src/a.ts",
            side: "head",
            start_line: 2,
            end_line: 3,
        });
    });

    test("show_code opens the diff when it shows those lines", async () => {
        const { handlers, open } = handlersFor("pull_request");
        await handlers.show_code({
            path: "src/a.ts",
            start_line: 2,
            end_line: 2,
        });
        expect(open).toHaveBeenCalledWith(
            { kind: "diff", path: "src/a.ts" },
            { start: 2, end: 2 },
            "head",
        );
    });

    test("show_code opens the file when the diff doesn't show those lines", async () => {
        const { handlers, open } = handlersFor("pull_request");
        await handlers.show_code({
            path: "src/a.ts",
            start_line: 9,
            end_line: 10,
        });
        expect(open).toHaveBeenCalledWith(
            { kind: "file", path: "src/a.ts", side: "head" },
            { start: 9, end: 10 },
            "head",
        );
    });

    test("show_code refuses lines past the end of the file", async () => {
        const { handlers, open } = handlersFor("repo");
        expect(
            await handlers.show_code({
                path: "src/a.ts",
                start_line: 5,
                end_line: 40,
            }),
        ).toBe("The file only has 10 lines.");
        expect(open).not.toHaveBeenCalled();
    });

    test("show_code stops recording references at the limit but keeps showing", async () => {
        const reference = vi.fn(() => fail("highlight_limit_reached"));
        const { handlers, open } = handlersFor("repo", fakeReads(), reference);
        const args = { path: "src/a.ts", start_line: 1, end_line: 1 };
        await handlers.show_code(args);
        expect(await handlers.show_code(args)).toBe("shown");
        expect(reference).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledTimes(2);
    });

    test("change tools explain themselves in a whole-repo review", async () => {
        const { handlers } = handlersFor("repo");
        expect(await handlers.list_changes({})).toContain("whole repository");
        expect(await handlers.read_diff({ path: "src/a.ts" })).toContain(
            "whole repository",
        );
    });

    test("list_changes lists each change", async () => {
        const { handlers } = handlersFor("branch");
        expect(await handlers.list_changes({})).toBe(
            "modified src/a.ts (+1 -1)",
        );
    });

    test("end_review asks the room to end", async () => {
        const { handlers, onEndRequested } = handlersFor("repo");
        await handlers.end_review({});
        expect(onEndRequested).toHaveBeenCalled();
    });
});

describe("transcript", () => {
    const message = (
        itemId: string,
        role: "user" | "assistant" | "system",
        text: string,
    ) =>
        (role === "system"
            ? {
                  itemId,
                  type: "message",
                  role,
                  content: [{ type: "input_text", text }],
              }
            : role === "user"
              ? {
                    itemId,
                    type: "message",
                    role,
                    status: "completed",
                    content: [{ type: "input_audio", transcript: text }],
                }
              : {
                    itemId,
                    type: "message",
                    role,
                    status: "completed",
                    content: [{ type: "output_audio", transcript: text }],
                }) as RealtimeItem;

    test("keeps spoken turns with their time and drops the app's notes", () => {
        const turns = transcriptTurns(
            [
                message("1", "assistant", "Hello."),
                message("2", "system", "The user selected lines 1–2."),
                message("3", "user", "Hi."),
                message("4", "user", ""),
            ],
            new Map([
                ["1", 0],
                ["3", 4],
            ]),
        );
        expect(turns).toEqual([
            { role: "agent", message: "Hello.", time_in_call_seconds: 0 },
            { role: "user", message: "Hi.", time_in_call_seconds: 4 },
        ]);
    });

    test("keeps a reply cut off before the provider finished it", () => {
        const unfinished = {
            itemId: "2",
            type: "message",
            role: "assistant",
            status: "in_progress",
            content: [],
        } as RealtimeItem;
        const streamed = new Map([
            ["2", "That covers the"],
            ["3", "And one more"],
        ]);
        expect(
            transcriptTurns(
                [message("1", "user", "Thanks."), unfinished],
                new Map([["3", 9]]),
                streamed,
            ),
        ).toEqual([
            { role: "user", message: "Thanks.", time_in_call_seconds: 0 },
            {
                role: "agent",
                message: "That covers the",
                time_in_call_seconds: 0,
            },
            { role: "agent", message: "And one more", time_in_call_seconds: 9 },
        ]);
    });

    test("keeps the reviewer's tool calls where they happened", () => {
        const lookup = (itemId: string, status: "in_progress" | "completed") =>
            ({
                itemId,
                type: "function_call",
                status,
                name: "read_file",
                arguments: '{"path":"src/a.ts"}',
                output: null,
            }) as RealtimeItem;
        const history = [
            message("1", "assistant", "Let me look."),
            lookup("2", "completed"),
            message("3", "assistant", "Found it."),
            lookup("4", "in_progress"),
        ];
        const firstHeard = new Map([
            ["1", 1],
            ["2", 2],
            ["3", 5],
            ["4", 6],
        ]);
        expect(captionLines(history, firstHeard, new Map())).toEqual([
            { role: "agent", message: "Let me look.", time_in_call_seconds: 1 },
            {
                role: "tool",
                message: "Read src/a.ts",
                time_in_call_seconds: 2,
                running: false,
            },
            { role: "agent", message: "Found it.", time_in_call_seconds: 5 },
            {
                role: "tool",
                message: "Reading src/a.ts…",
                time_in_call_seconds: 6,
                running: true,
            },
        ]);
        // The saved transcript keeps them too, in their finished wording.
        expect(transcriptTurns(history, firstHeard)).toEqual([
            { role: "agent", message: "Let me look.", time_in_call_seconds: 1 },
            { role: "tool", message: "Read src/a.ts", time_in_call_seconds: 2 },
            { role: "agent", message: "Found it.", time_in_call_seconds: 5 },
            { role: "tool", message: "Read src/a.ts", time_in_call_seconds: 6 },
        ]);
    });

    test("keeps the most recent turns within the limits", () => {
        const turns: TranscriptTurn[] = Array.from({ length: 320 }, (_, i) => ({
            role: "agent",
            message: `turn ${i}`,
            time_in_call_seconds: i,
        }));
        const bounded = boundTranscript(turns);
        expect(bounded).toHaveLength(300);
        expect(bounded[0].message).toBe("turn 20");
        expect(
            boundTranscript([
                {
                    role: "user",
                    message: "x".repeat(5000),
                    time_in_call_seconds: 0,
                },
            ])[0].message,
        ).toHaveLength(4000);
    });
});

describe("selection note", () => {
    test("names the lines and includes the code", () => {
        const note = selectionNote(
            {
                documentKey: "file:head:src/a.ts",
                path: "src/a.ts",
                side: "head",
                range: { start: 2, end: 3 },
            },
            file(tenLines),
        );
        expect(note).toContain("lines 2–3 of src/a.ts");
        expect(note).toContain("2: line 2\n3: line 3");
        expect(note).toContain("Don't respond");
    });

    test("says when the lines are from before the changes", () => {
        expect(
            selectionNote({
                documentKey: "diff:src/a.ts",
                path: "src/a.ts",
                side: "before",
                range: { start: 4, end: 4 },
            }),
        ).toContain("line 4 of src/a.ts as it was before the changes");
    });
});
