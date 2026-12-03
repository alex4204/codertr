import { expect, test } from "vitest";

import { toolActivity } from "@/lib/utils/realtime/tool-activity";

test("says what each lookup is doing", () => {
    expect(toolActivity("list_files", '{"path":"src"}')).toBe(
        "Looking through src/…",
    );
    expect(toolActivity("list_files", "{}")).toBe(
        "Looking through the repository…",
    );
    expect(toolActivity("read_file", '{"path":"src/lib/content.ts"}')).toBe(
        "Reading src/lib/content.ts…",
    );
    expect(toolActivity("search_code", '{"query":"tailwind"}')).toBe(
        "Searching for “tailwind”…",
    );
    expect(toolActivity("list_changes", "{}")).toBe("Checking the changes…");
    expect(toolActivity("read_diff", '{"path":"app.py"}')).toBe(
        "Reading the changes to app.py…",
    );
});

test("labels the other tools, and copes with unknown tools and arguments", () => {
    expect(
        toolActivity(
            "show_code",
            '{"path":"a.ts","start_line":3,"end_line":9}',
        ),
    ).toBe("Showing a.ts, lines 3–9…");
    expect(toolActivity("end_review", "{}")).toBe("Ending the review…");
    expect(toolActivity("mystery", "{}")).toBeUndefined();
    expect(toolActivity("read_file", "not json")).toBe("Reading a file…");
});

test("says what each lookup did once it's done", () => {
    expect(toolActivity("read_file", '{"path":"a.ts"}', true)).toBe(
        "Read a.ts",
    );
    expect(toolActivity("search_code", '{"query":"x"}', true)).toBe(
        "Searched for “x”",
    );
    expect(toolActivity("list_files", "{}", true)).toBe(
        "Looked through the repository",
    );
    expect(
        toolActivity("show_code", '{"path":"a.ts","start_line":4}', true),
    ).toBe("Showed a.ts, line 4");
    expect(toolActivity("submit_review_summary", "{}", true)).toBe(
        "Wrote the summary",
    );
});
