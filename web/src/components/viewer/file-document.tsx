"use client";

import { use, useEffect, useRef } from "react";

import { CodeBlock } from "@/components/ui/code-block/code-block";
import { CodeBlockContent } from "@/components/ui/code-block/code-block-content";
import { CodeBlockLine } from "@/components/ui/code-block/code-block-line";
import { CodeTokens } from "@/components/viewer/code-tokens";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import type { Side } from "@/lib/types/reviews";
import type { LineRange, ViewerDocuments } from "@/lib/types/viewer";
import { inRange } from "@/lib/utils/viewer/line-range";
import { revealLine, selectedRange } from "@/lib/utils/viewer/selection";

// One file at the review's pinned revision, with line numbers. Suspends
// while it loads. The reviewer's highlight is tinted and scrolled to; the
// user selects lines by selecting code, reported through onSelect.
const FileDocument = ({
    documents,
    path,
    side,
    highlight,
    target,
    selection,
    onSelect,
}: {
    documents: ViewerDocuments;
    path: string;
    side: Side;
    highlight?: LineRange;
    // The lines to scroll to.
    target?: LineRange;
    selection?: LineRange;
    onSelect: (range: LineRange) => void;
}) => {
    const loaded = use(documents.file(path, side));
    const content = useRef<HTMLPreElement>(null);

    useEffect(() => {
        if (target)
            revealLine(content.current, `[data-line="${target.start}"]`);
    }, [target]);

    if (!loaded.ok) return <ViewerNotice>{loaded.message}</ViewerNotice>;

    const reportSelection = () => {
        const range =
            content.current && selectedRange(content.current, "data-line");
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
                    aria-label={
                        side === "before" ? `${path}, before the changes` : path
                    }
                    className="h-full"
                    onMouseUp={reportSelection}
                    onKeyUp={reportSelection}
                >
                    {loaded.lines.map((tokens, index) => (
                        <CodeBlockLine
                            key={index}
                            data-line={index + 1}
                            variant={
                                inRange(index + 1, highlight) ||
                                inRange(index + 1, selection)
                                    ? "highlighted"
                                    : "default"
                            }
                            className={
                                inRange(index + 1, highlight)
                                    ? "bg-primary/10"
                                    : undefined
                            }
                        >
                            <CodeTokens tokens={tokens} />
                        </CodeBlockLine>
                    ))}
                </CodeBlockContent>
            </CodeBlock>
        </div>
    );
};

export { FileDocument };
