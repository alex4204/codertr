"use client";

import { use, useEffect, useRef } from "react";

import { CodeBlock } from "@/components/ui/code-block/code-block";
import { CodeBlockContent } from "@/components/ui/code-block/code-block-content";
import { CodeBlockLine } from "@/components/ui/code-block/code-block-line";
import { CodeTokens } from "@/components/viewer/code-tokens";
import { DiffGutter } from "@/components/viewer/diff-gutter";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import type { Side } from "@/lib/types/reviews";
import type {
    LineRange,
    ViewerDocuments,
    ViewerLines,
} from "@/lib/types/viewer";
import {
    diffSelection,
    rowLine,
    rowMarked,
    rowVariant,
} from "@/lib/utils/viewer/diff-rows";
import { revealLine, selectedRange } from "@/lib/utils/viewer/selection";

// One changed file's unified diff, numbered on both sides. Suspends while it
// loads. The reviewer's highlight is on one side; the user's selection
// reports head lines when it touches any, otherwise before lines.
const DiffDocument = ({
    documents,
    path,
    highlight,
    target,
    selection,
    onSelect,
}: {
    documents: ViewerDocuments;
    path: string;
    highlight?: ViewerLines;
    // The lines to scroll to.
    target?: ViewerLines;
    selection?: ViewerLines;
    onSelect: (side: Side, range: LineRange) => void;
}) => {
    const loaded = use(documents.diff(path));
    const content = useRef<HTMLPreElement>(null);

    useEffect(() => {
        if (target)
            revealLine(
                content.current,
                `[data-${target.side}-line="${target.range.start}"]`,
            );
    }, [target]);

    if (!loaded.ok) return <ViewerNotice>{loaded.message}</ViewerNotice>;
    if (loaded.rows.length === 0)
        return (
            <ViewerNotice>
                GitHub doesn&apos;t show a diff for this file, for example
                because it is binary or too large.
            </ViewerNotice>
        );

    // data-row numbers rows from one, so a selection maps back to rows.
    const reportSelection = () => {
        const rows =
            content.current && selectedRange(content.current, "data-row");
        const picked =
            rows && diffSelection(loaded.rows.slice(rows.start - 1, rows.end));
        if (picked) onSelect(picked.side, picked.range);
    };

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
                    {loaded.rows.map((row, index) => (
                        <CodeBlockLine
                            key={index}
                            data-row={index + 1}
                            data-head-line={rowLine(row, "head")}
                            data-before-line={rowLine(row, "before")}
                            variant={
                                rowMarked(row, highlight) ||
                                rowMarked(row, selection)
                                    ? "highlighted"
                                    : rowVariant(row)
                            }
                            className={
                                row.kind === "hunk"
                                    ? "bg-muted/50 text-muted-foreground"
                                    : rowMarked(row, highlight)
                                      ? "bg-primary/10"
                                      : undefined
                            }
                        >
                            {row.kind !== "hunk" && (
                                <>
                                    <DiffGutter line={rowLine(row, "before")} />
                                    <DiffGutter line={rowLine(row, "head")} />
                                </>
                            )}
                            <CodeTokens tokens={loaded.tokens[index]} />
                        </CodeBlockLine>
                    ))}
                </CodeBlockContent>
            </CodeBlock>
        </div>
    );
};

export { DiffDocument };
