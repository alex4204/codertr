import type { ApiError } from "@/lib/types/api";
import type {
    Changes,
    FileDiff,
    ReviewFile,
    SearchMatch,
    TreeListing,
} from "@/lib/types/reviews";

// What the reviewer's tools return to the model: short plain text it can
// reason about and talk through. Never markdown, never thrown errors.

// At most this many lines per read_file call, as the contract says.
const maxReadLines = 300;

// A failed read as a sentence the reviewer can say or recover from.
const toolError = ({ code, message, retryAfter }: ApiError) => {
    const sentences: Record<string, string> = {
        path_not_found: "That path doesn't exist at this commit.",
        invalid_path: "That isn't a valid path in this repository.",
        binary_file: "That's a binary file, so it can't be read as text.",
        file_too_large: "That file is too large to read.",
        github_rate_limited: `GitHub is limiting requests right now.${retryAfter ? ` Try again in ${retryAfter} seconds.` : ""}`,
        github_unavailable: "GitHub isn't responding right now.",
        comparison_unavailable: "This review isn't comparing changes.",
        github_reauthorization_required:
            "GitHub access needs renewing. The user has to sign in again.",
        network_error: "The code couldn't be reached. Try again.",
    };
    return sentences[code] ?? message;
};

// One entry per line: `dir/` for folders, `name  size` for files.
const formatTree = (path: string, { entries, truncated }: TreeListing) => {
    if (entries.length === 0) return `${path || "The repository"} is empty.`;
    const lines = entries.map(({ path: entry, type, size }) =>
        type === "dir"
            ? `${entry}/`
            : size === null
              ? entry
              : `${entry}  ${size} bytes`,
    );
    return [
        ...lines,
        ...(truncated
            ? ["(This folder has more entries than are listed.)"]
            : []),
    ].join("\n");
};

// Each match's path and its first fragment, on one line each.
const formatSearch = (query: string, matches: SearchMatch[]) =>
    matches.length === 0
        ? `No matches for "${query}". Search only covers the default branch.`
        : matches
              .map(({ path, fragments }) => {
                  const fragment = fragments[0]?.replace(/\s+/g, " ").trim();
                  return fragment ? `${path}: ${fragment.slice(0, 160)}` : path;
              })
              .join("\n");

// Numbered lines from a file, at most maxReadLines per call. Out-of-range
// requests are clamped to the file, and an empty range says so.
const formatFileLines = (
    file: ReviewFile,
    startLine?: number,
    endLine?: number,
) => {
    const lines = file.content.split("\n");
    const total = lines.length;
    const start = Math.max(1, startLine ?? 1);
    const end = Math.min(total, endLine ?? total, start + maxReadLines - 1);
    if (start > total) return `The file has ${total} lines.`;
    const numbered = lines
        .slice(start - 1, end)
        .map((line, index) => `${start + index}: ${line}`);
    return [
        `The file has ${total} lines${file.truncated ? " (cut short by the size limit)" : ""}. Lines ${start}–${end}:`,
        ...numbered,
        ...(end < Math.min(total, endLine ?? total)
            ? [`(Stopped at line ${end}. Read on from line ${end + 1}.)`]
            : []),
    ].join("\n");
};

// One changed file per line, with its status and size of change.
const formatChanges = ({ changes, truncated }: Changes) =>
    changes.length === 0
        ? "No files changed."
        : [
              ...changes.map(
                  ({ path, previous_path, status, additions, deletions }) =>
                      `${status} ${previous_path ? `${previous_path} -> ` : ""}${path} (+${additions} -${deletions})`,
              ),
              ...(truncated ? ["(More files changed than are listed.)"] : []),
          ].join("\n");

// A changed file's patch, or why there isn't one.
const formatDiff = ({ change, patch, patch_status: status }: FileDiff) =>
    patch === null
        ? `There's no diff for ${change.path}, for example because it is binary or too large.`
        : [
              patch,
              ...(status === "truncated"
                  ? ["(The diff was cut short by the size limit.)"]
                  : []),
          ].join("\n");

export {
    formatChanges,
    formatDiff,
    formatFileLines,
    formatSearch,
    formatTree,
    maxReadLines,
    toolError,
};
