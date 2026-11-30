import {
    listFilesArgsSchema,
    readDiffArgsSchema,
    readFileArgsSchema,
    searchCodeArgsSchema,
    showCodeArgsSchema,
    type ToolDependencies,
    type ToolHandler,
} from "@/lib/types/realtime";
import { summarySchema, type Side } from "@/lib/types/reviews";
import type { LineRange } from "@/lib/types/viewer";
import {
    formatChanges,
    formatDiff,
    formatFileLines,
    formatSearch,
    formatTree,
    toolError,
} from "@/lib/utils/realtime/tool-text";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";
import {
    inRange,
    normaliseRange,
    rowLine,
} from "@/lib/utils/viewer/line-range";
import { parseDiff } from "@/lib/utils/viewer/parse-diff";

const invalid = (tool: string, expected: string) =>
    `${tool} needs ${expected}.`;

// Whether a changed file's diff shows any of `range` on `side`, so show_code
// can open the diff instead of the whole file.
const diffShows = async (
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
    if (!change) return null;
    const diff = await reads.diff(change.path);
    const shown =
        diff.success &&
        diff.data.patch !== null &&
        parseDiff(diff.data.patch).some((row) =>
            inRange(rowLine(row, side), range),
        );
    return shown ? change.path : null;
};

// The reviewer's tools, as the review contract defines them. Each validates
// its arguments, reads through the shared cache, and answers with short text;
// failures come back as sentences, never as thrown errors, so the reviewer
// can recover in speech.
const reviewToolHandlers = ({
    mode,
    reads,
    client,
    open,
    onEndRequested,
    onSummary,
}: ToolDependencies): Record<string, ToolHandler> => {
    // Set once the review reaches its reference limit: code still shows, but
    // no more references are recorded.
    const references = { stopped: false };

    return {
        list_files: async (args) => {
            const parsed = listFilesArgsSchema.safeParse(args ?? {});
            if (!parsed.success) return invalid("list_files", "a folder path");
            // Paths are relative to the root, so leading and trailing
            // slashes ("/src/", "src/") are dropped: ^\/+ matches slashes at
            // the start and \/+$ slashes at the end.
            const path = parsed.data.path?.replace(/^\/+|\/+$/g, "") ?? "";
            const listing = await reads.tree(path);
            return listing.success
                ? formatTree(path, listing.data)
                : toolError(listing.error);
        },

        search_code: async (args) => {
            const parsed = searchCodeArgsSchema.safeParse(args);
            if (!parsed.success)
                return invalid("search_code", "a query of 1 to 200 characters");
            const result = await reads.search(parsed.data.query);
            return result.success
                ? formatSearch(parsed.data.query, result.data.matches)
                : toolError(result.error);
        },

        read_file: async (args) => {
            const parsed = readFileArgsSchema.safeParse(args);
            if (!parsed.success) return invalid("read_file", "a file path");
            const { path, start_line, end_line, side = "head" } = parsed.data;
            const result = await reads.file(path, side);
            return result.success
                ? formatFileLines(result.data.file, start_line, end_line)
                : toolError(result.error);
        },

        show_code: async (args) => {
            const parsed = showCodeArgsSchema.safeParse(args);
            if (!parsed.success)
                return invalid(
                    "show_code",
                    "a file path, a start line and an end line",
                );
            const { path, start_line, end_line, side = "head" } = parsed.data;
            const range = normaliseRange(start_line, end_line);
            if (!range) return "Those line numbers aren't valid.";
            const file = await reads.file(path, side);
            if (!file.success) return toolError(file.error);
            const total = file.data.file.content.split("\n").length;
            if (range.end > total) return `The file only has ${total} lines.`;

            const diffPath =
                mode === "repo"
                    ? null
                    : await diffShows(reads, path, side, range);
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
                if (
                    !recorded.success &&
                    recorded.error.code === "highlight_limit_reached"
                )
                    references.stopped = true;
            }
            return "shown";
        },

        list_changes: async () => {
            if (mode === "repo")
                return "This review is of the whole repository, so there are no changes to list.";
            const changes = await reads.changes();
            return changes.success
                ? formatChanges(changes.data)
                : toolError(changes.error);
        },

        read_diff: async (args) => {
            const parsed = readDiffArgsSchema.safeParse(args);
            if (!parsed.success)
                return invalid("read_diff", "a changed file's path");
            if (mode === "repo")
                return "This review is of the whole repository, so there are no diffs.";
            const diff = await reads.diff(parsed.data.path);
            return diff.success ? formatDiff(diff.data) : toolError(diff.error);
        },

        end_review: async () => {
            onEndRequested();
            return "Ending the review.";
        },

        submit_review_summary: async (args) => {
            const parsed = summarySchema.safeParse(args);
            if (!parsed.success)
                return "The summary needs overview, topics, suggestions and open_questions.";
            onSummary(parsed.data);
            return "Summary received.";
        },
    };
};

export { reviewToolHandlers };
