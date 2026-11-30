import type { CodeToken, DiffRow } from "@/lib/types/viewer";
import { highlightLines } from "@/lib/utils/viewer/highlighter";

// Highlights a diff's rows. Each side is highlighted as one continuous piece
// of code (head: context and added rows; before: context and removed rows),
// so multi-line constructs such as strings and comments colour correctly,
// then each row takes its tokens from its own side. Hunk headers stay plain.
const highlightDiff = async (
    rows: DiffRow[],
    language: string | undefined,
): Promise<CodeToken[][]> => {
    const head = rows.filter(
        (row) => row.kind === "context" || row.kind === "added",
    );
    const before = rows.filter((row) => row.kind === "removed");
    const [headTokens, beforeTokens] = await Promise.all([
        highlightLines(head.map((row) => row.text).join("\n"), language),
        highlightLines(before.map((row) => row.text).join("\n"), language),
    ]);
    const tokensFor = new Map<DiffRow, CodeToken[]>([
        ...head.map((row, index) => [row, headTokens[index]] as const),
        ...before.map((row, index) => [row, beforeTokens[index]] as const),
    ]);
    return rows.map((row) => tokensFor.get(row) ?? [{ content: row.text }]);
};

export { highlightDiff };
