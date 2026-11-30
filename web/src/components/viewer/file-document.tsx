"use client";

import { useEffect, useRef } from "react";

import { CodeBlock } from "@/components/ui/code-block/code-block";
import { CodeBlockContent } from "@/components/ui/code-block/code-block-content";
import { CodeBlockLine } from "@/components/ui/code-block/code-block-line";
import { CodeTokens } from "@/components/viewer/code-tokens";
import { DocumentLoading } from "@/components/viewer/document-loading";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import { useLoaded } from "@/hooks/use-loaded";
import type { Side } from "@/lib/types/reviews";
import type { LineRange } from "@/lib/types/viewer";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";
import { highlightLines, languageFor } from "@/lib/utils/viewer/highlighter";
import { inRange, normaliseRange } from "@/lib/utils/viewer/line-range";
import { scrollBehaviour } from "@/lib/utils/viewer/scroll-behaviour";
import { selectedLines } from "@/lib/utils/viewer/selected-lines";

// Reads a file once (shared with the reviewer's tools) and highlights it.
const loadFile = async (reads: ReviewReads, path: string, side: Side) => {
    const result = await reads.file(path, side);
    if (!result.success)
        return { ok: false, message: result.error.message } as const;
    const { file } = result.data;
    return {
        ok: true,
        file,
        lines: await highlightLines(
            file.content,
            languageFor(file.path, file.language),
        ),
    } as const;
};

// One file at the review's pinned revision, with line numbers. The
// reviewer's highlight is tinted and scrolled into view; the user's selection
// (made by selecting code as usual) is shaded and reported through onSelect.
const FileDocument = ({
    reads,
    path,
    side,
    highlight,
    selection,
    onSelect,
}: {
    reads: ReviewReads;
    path: string;
    side: Side;
    highlight?: LineRange;
    selection?: LineRange;
    onSelect: (range: LineRange) => void;
}) => {
    const content = useRef<HTMLPreElement>(null);
    const loaded = useLoaded(`${side}:${path}`, () =>
        loadFile(reads, path, side),
    );
    const ready = loaded?.ok === true;

    useEffect(() => {
        if (!ready || !highlight) return;
        content.current
            ?.querySelector(`[data-line="${highlight.start}"]`)
            ?.scrollIntoView({ block: "center", behavior: scrollBehaviour() });
    }, [ready, highlight]);

    if (!loaded) return <DocumentLoading label={`Loading ${path}`} />;
    if (!loaded.ok) return <ViewerNotice>{loaded.message}</ViewerNotice>;

    const reportSelection = () => {
        const lines =
            content.current && selectedLines(content.current, "data-line");
        const range = lines && normaliseRange(lines[0], lines[1]);
        if (range) onSelect(range);
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {loaded.file.truncated && (
                <ViewerNotice>
                    This file is long, so only its beginning is shown.
                </ViewerNotice>
            )}
            <CodeBlock className="min-h-0 flex-1 rounded-none border-0">
                <CodeBlockContent
                    ref={content}
                    lineNumbers
                    aria-label={`${path}${side === "before" ? ", before the changes" : ""}`}
                    className="h-full"
                    onMouseUp={reportSelection}
                    onKeyUp={reportSelection}
                >
                    {loaded.lines.map((tokens, index) => {
                        const line = index + 1;
                        const highlighted = inRange(line, highlight);
                        return (
                            <CodeBlockLine
                                key={line}
                                data-line={line}
                                variant={
                                    highlighted || inRange(line, selection)
                                        ? "highlighted"
                                        : "default"
                                }
                                className={
                                    highlighted ? "bg-primary/10" : undefined
                                }
                            >
                                <CodeTokens tokens={tokens} />
                            </CodeBlockLine>
                        );
                    })}
                </CodeBlockContent>
            </CodeBlock>
        </div>
    );
};

export { FileDocument };
