import type { z } from "zod";

import type { ApiResponse } from "@/lib/types/api";
import {
    listFilesArgsSchema,
    readDiffArgsSchema,
    readFileArgsSchema,
    searchCodeArgsSchema,
    showCodeArgsSchema,
    type ReviewToolName,
    type ToolDependencies,
    type ToolHandler,
} from "@/lib/types/realtime";
import type { ReviewReads, Side } from "@/lib/types/reviews";
import type { LineRange } from "@/lib/types/viewer";
import {
    formatChanges,
    formatDiff,
    formatFileLines,
    formatSearch,
    formatTree,
    toolError,
} from "@/lib/utils/realtime/tool-text";
import { rowLine } from "@/lib/utils/viewer/diff-rows";
import { inRange, normaliseRange } from "@/lib/utils/viewer/line-range";
import { parseDiff } from "@/lib/utils/viewer/parse-diff";

// Runs a tool with its arguments validated by `schema`, or says what it needs.
const validated =
    <S extends z.ZodType>(
        schema: S,
        needs: string,
        run: (args: z.output<S>) => Promise<string>,
    ): ToolHandler =>
    async (args) => {
        const parsed = schema.safeParse(args ?? {});
        return parsed.success ? run(parsed.data) : `This tool needs ${needs}.`;
    };

// A read's text for the model, or its error as a sentence.
const answer = <T>(result: ApiResponse<T>, format: (data: T) => string) =>
    result.success ? format(result.data) : toolError(result.error);

const notComparing =
    "This review is of the whole repository, so there are no changes.";

// The changed file whose diff shows any of `range` on `side`, so show_code
// can open the diff rather than the whole file; null when there's none.
const diffShowing = async (
    reads: ReviewReads,
    path: string,
    side: Side,
    range: LineRange,
) => {
    const changes = await reads.changes();
    const change = changes.success
        ? changes.data.changes.find(
              (item) =>
                  item.path === path ||
                  (side === "before" && item.previous_path === path),
          )
        : undefined;
    const diff = change && (await reads.diff(change.path));
    const shows =
        diff?.success &&
        diff.data.patch !== null &&
        parseDiff(diff.data.patch).some((row) =>
            inRange(rowLine(row, side), range),
        );
    return shows && change ? change.path : null;
};

// The reviewer's tools, as the review contract defines them. Each reads
// through the shared cache and answers with short text; failures come back as
// sentences, never as thrown errors, so the reviewer can recover in speech.
// A file or diff the reviewer reads opens in the viewer too, scrolled to the
// lines it read but not highlighted, so what it talks about is on screen even
// when it doesn't call show_code.
const reviewToolHandlers = ({
    mode,
    reads,
    client,
    open,
    reveal,
    onEndRequested,
}: ToolDependencies): Record<ReviewToolName, ToolHandler> => {
    // Set once the review reaches its reference limit: code still shows, but
    // no more references are recorded.
    const references = { stopped: false };

    return {
        list_files: validated(
            listFilesArgsSchema,
            "a folder path",
            async (args) => {
                // Paths are relative to the root, so leading and trailing slashes
                // are dropped: ^\/+ matches those at the start, \/+$ at the end.
                const path = args.path?.replace(/^\/+|\/+$/g, "") ?? "";
                return answer(await reads.tree(path), (data) =>
                    formatTree(path, data),
                );
            },
        ),

        search_code: validated(
            searchCodeArgsSchema,
            "a query of 1 to 200 characters",
            async ({ query }) =>
                answer(await reads.search(query), ({ matches }) =>
                    formatSearch(query, matches),
                ),
        ),

        read_file: validated(
            readFileArgsSchema,
            "a file path",
            async ({ path, side, start_line, end_line }) => {
                const file = await reads.file(path, side);
                if (file.success)
                    reveal(
                        { kind: "file", path, side },
                        start_line === undefined
                            ? undefined
                            : (normaliseRange(
                                  start_line,
                                  end_line ?? start_line,
                              ) ?? undefined),
                    );
                return answer(file, ({ file }) =>
                    formatFileLines(file, start_line, end_line),
                );
            },
        ),

        show_code: validated(
            showCodeArgsSchema,
            "a file path, a start line and an end line",
            async ({ path, side, start_line, end_line }) => {
                const range = normaliseRange(start_line, end_line);
                if (!range) return "Those line numbers aren't valid.";
                const file = await reads.file(path, side);
                if (!file.success) return toolError(file.error);
                const total = file.data.file.content.split("\n").length;
                if (range.end > total)
                    return `The file only has ${total} lines.`;

                const diffPath =
                    mode === "repo"
                        ? null
                        : await diffShowing(reads, path, side, range);
                open(
                    diffPath
                        ? { kind: "diff", path: diffPath }
                        : { kind: "file", path, side },
                    range,
                    side,
                );
                if (!references.stopped) {
                    const recorded = await client.reference({
                        path,
                        side,
                        start_line: range.start,
                        end_line: range.end,
                    });
                    references.stopped =
                        !recorded.success &&
                        recorded.error.code === "highlight_limit_reached";
                }
                return "shown";
            },
        ),

        list_changes: async () =>
            mode === "repo"
                ? notComparing
                : answer(await reads.changes(), formatChanges),

        read_diff: validated(
            readDiffArgsSchema,
            "a changed file's path",
            async ({ path }) => {
                if (mode === "repo") return notComparing;
                const diff = await reads.diff(path);
                if (diff.success) reveal({ kind: "diff", path });
                return answer(diff, formatDiff);
            },
        ),

        end_review: async () => {
            onEndRequested();
            return "Ending the review.";
        },
    };
};

export { reviewToolHandlers };
