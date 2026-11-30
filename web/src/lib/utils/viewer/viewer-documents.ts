import type { ReviewReads, Side } from "@/lib/types/reviews";
import type { HighlightedDiff, HighlightedFile } from "@/lib/types/viewer";
import { highlightDiff } from "@/lib/utils/viewer/highlight-diff";
import {
    extensionOf,
    highlightLines,
    languageFor,
} from "@/lib/utils/viewer/highlighter";
import { parseDiff } from "@/lib/utils/viewer/parse-diff";

// What the viewer shows, each read and highlighted once per room, as
// promises for React's use(). Every result is kept, failures included, so a
// render always gets the same promise back; reopening the room tries again.
const viewerDocuments = (reads: ReviewReads) => {
    const kept = new Map<string, Promise<unknown>>();
    const once = <T>(key: string, load: () => Promise<T>): Promise<T> => {
        if (!kept.has(key)) kept.set(key, load());
        return kept.get(key) as Promise<T>;
    };

    return {
        folder: (path: string) => once(`tree:${path}`, () => reads.tree(path)),
        changes: () => once("changes", () => reads.changes()),
        file: (path: string, side: Side) =>
            once(`file:${side}:${path}`, async (): Promise<HighlightedFile> => {
                const result = await reads.file(path, side);
                if (!result.success)
                    return { ok: false, message: result.error.message };
                const { file } = result.data;
                const language = languageFor(file.path, file.language);
                return {
                    ok: true,
                    file,
                    lines: await highlightLines(file.content, language),
                };
            }),
        diff: (path: string) =>
            once(`diff:${path}`, async (): Promise<HighlightedDiff> => {
                const result = await reads.diff(path);
                if (!result.success)
                    return { ok: false, message: result.error.message };
                const { patch, patch_status: status } = result.data;
                const rows = patch ? parseDiff(patch) : [];
                const language = languageFor(path, extensionOf(path));
                return {
                    ok: true,
                    status,
                    rows,
                    tokens: await highlightDiff(rows, language),
                };
            }),
    };
};

export { viewerDocuments };
