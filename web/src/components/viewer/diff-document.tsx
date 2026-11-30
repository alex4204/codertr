"use client";

import { useEffect, useRef } from "react";

import { CodeBlock } from "@/components/ui/code-block/code-block";
import { CodeBlockContent } from "@/components/ui/code-block/code-block-content";
import { CodeBlockLine } from "@/components/ui/code-block/code-block-line";
import { CodeTokens } from "@/components/viewer/code-tokens";
import { DiffGutter } from "@/components/viewer/diff-gutter";
import { DocumentLoading } from "@/components/viewer/document-loading";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import { useLoaded } from "@/hooks/use-loaded";
import type { Side } from "@/lib/types/reviews";
import type { DiffRow, LineRange, ViewerLines } from "@/lib/types/viewer";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";
import { highlightDiff } from "@/lib/utils/viewer/highlight-diff";
import { extensionOf, languageFor } from "@/lib/utils/viewer/highlighter";
import { diffSelection, inRange, rowLine } from "@/lib/utils/viewer/line-range";
import { parseDiff } from "@/lib/utils/viewer/parse-diff";
import { scrollBehaviour } from "@/lib/utils/viewer/scroll-behaviour";
import { selectedLines } from "@/lib/utils/viewer/selected-lines";

// Reads one changed file's patch once and highlights it.
const loadDiff = async (reads: ReviewReads, path: string) => {
    const result = await reads.diff(path);
    if (!result.success)
        return { ok: false, message: result.error.message } as const;
    const { patch, patch_status: status } = result.data;
    const rows = patch ? parseDiff(patch) : [];
    return {
        ok: true,
        status,
        rows,
        tokens: await highlightDiff(rows, languageFor(path, extensionOf(path))),
    } as const;
};

const rowVariant = (row: DiffRow) =>
    row.kind === "added" || row.kind === "removed" ? row.kind : "default";

// One changed file's unified diff, numbered on both sides. The reviewer's
// highlight is on one side (`highlight.side`); the user's selection reports
// head lines when it touches any, otherwise before lines.
const DiffDocument = ({
    reads,
    path,
    highlight,
    selection,
    onSelect,
}: {
    reads: ReviewReads;
    path: string;
    highlight?: Pick<ViewerLines, "side" | "range">;
    selection?: Pick<ViewerLines, "side" | "range">;
    onSelect: (side: Side, range: LineRange) => void;
}) => {
    const content = useRef<HTMLPreElement>(null);
    const loaded = useLoaded(`diff:${path}`, () => loadDiff(reads, path));
    const ready = loaded?.ok === true;

    useEffect(() => {
        if (!ready || !highlight) return;
        content.current
            ?.querySelector(
                `[data-${highlight.side}-line="${highlight.range.start}"]`,
            )
            ?.scrollIntoView({ block: "center", behavior: scrollBehaviour() });
    }, [ready, highlight]);

    if (!loaded)
        return <DocumentLoading label={`Loading the changes to ${path}`} />;
    if (!loaded.ok) return <ViewerNotice>{loaded.message}</ViewerNotice>;
    if (loaded.rows.length === 0)
        return (
            <ViewerNotice>
                GitHub doesn&apos;t show a diff for this file, for example
                because it is binary or too large.
            </ViewerNotice>
        );

    const reportSelection = () => {
        const between =
            content.current && selectedLines(content.current, "data-row");
        const picked =
            between &&
            diffSelection(
                loaded.rows.slice(
                    Math.min(...between),
                    Math.max(...between) + 1,
                ),
            );
        if (picked) onSelect(picked.side, picked.range);
    };
    const marked = (
        row: DiffRow,
        lines?: Pick<ViewerLines, "side" | "range">,
    ) => lines !== undefined && inRange(rowLine(row, lines.side), lines.range);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {loaded.status === "truncated" && (
                <ViewerNotice>
                    This diff is long, so only its beginning is shown.
                </ViewerNotice>
            )}
            <CodeBlock className="min-h-0 flex-1 rounded-none border-0">
                <CodeBlockContent
                    ref={content}
                    aria-label={`Changes to ${path}`}
                    className="h-full"
                    onMouseUp={reportSelection}
                    onKeyUp={reportSelection}
                >
                    {loaded.rows.map((row, index) =>
                        row.kind === "hunk" ? (
                            <CodeBlockLine
                                key={index}
                                data-row={index}
                                className="bg-muted/50 text-muted-foreground"
                            >
                                {row.text}
                            </CodeBlockLine>
                        ) : (
                            <CodeBlockLine
                                key={index}
                                data-row={index}
                                data-head-line={rowLine(row, "head")}
                                data-before-line={rowLine(row, "before")}
                                variant={
                                    marked(row, highlight) ||
                                    marked(row, selection)
                                        ? "highlighted"
                                        : rowVariant(row)
                                }
                                className={
                                    marked(row, highlight)
                                        ? "bg-primary/10"
                                        : undefined
                                }
                            >
                                <DiffGutter line={rowLine(row, "before")} />
                                <DiffGutter line={rowLine(row, "head")} />
                                <CodeTokens tokens={loaded.tokens[index]} />
                            </CodeBlockLine>
                        ),
                    )}
                </CodeBlockContent>
            </CodeBlock>
        </div>
    );
};

export { DiffDocument };
