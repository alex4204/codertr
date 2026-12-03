"use client";

import { CodeBracketIcon } from "@heroicons/react/24/outline";
import { Suspense } from "react";

import { Button } from "@/components/ui/button/button";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";
import { DiffDocument } from "@/components/viewer/diff-document";
import { DocumentLoading } from "@/components/viewer/document-loading";
import { FileDocument } from "@/components/viewer/file-document";
import { ViewerSidebar } from "@/components/viewer/viewer-sidebar";
import { ViewerTabs } from "@/components/viewer/viewer-tabs";
import type { ReviewMode } from "@/lib/types/reviews";
import type { Viewer, ViewerDocuments } from "@/lib/types/viewer";
import { describeRange, documentKey } from "@/lib/utils/viewer/line-range";

// The code viewer: the repository's files (and, for a branch or pull request,
// its changed files) beside tabs of open files and diffs. The user and the
// reviewer's tools drive the same `viewer` state, so whatever the reviewer
// shows opens here. The user's selected lines, which the reviewer is told
// about during a call, show in a bar under the code with a way to clear them.
const ReviewViewer = ({
    mode,
    viewer,
    documents,
}: {
    mode: ReviewMode;
    viewer: Viewer;
    documents: ViewerDocuments;
}) => {
    const { state, open, activate, close, select } = viewer;
    const active = state.documents.find(
        (document) => documentKey(document) === state.activeKey,
    );
    const highlight =
        state.highlight?.documentKey === state.activeKey
            ? state.highlight
            : undefined;
    const selection =
        state.selection?.documentKey === state.activeKey
            ? state.selection
            : undefined;
    // Where the active document scrolls: what was just revealed in it, or
    // its highlight when the user comes back to it.
    const target =
        state.reveal?.documentKey === state.activeKey
            ? state.reveal
            : highlight;

    return (
        <section
            aria-label="Code"
            className="flex h-full min-h-0 overflow-hidden rounded-xl border bg-card"
        >
            <aside className="hidden w-64 shrink-0 overflow-y-auto border-e md:block">
                <ViewerSidebar
                    mode={mode}
                    documents={documents}
                    active={active}
                    onOpen={open}
                />
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
                {state.documents.length > 0 && (
                    <ViewerTabs
                        documents={state.documents}
                        activeKey={state.activeKey}
                        onActivate={activate}
                        onClose={close}
                    />
                )}
                {active ? (
                    <Suspense
                        key={state.activeKey}
                        fallback={
                            <DocumentLoading label={`Loading ${active.path}`} />
                        }
                    >
                        {active.kind === "file" ? (
                            <FileDocument
                                documents={documents}
                                path={active.path}
                                side={active.side}
                                highlight={highlight?.range}
                                target={target?.range}
                                selection={selection?.range}
                                onSelect={(range) =>
                                    select({
                                        documentKey: documentKey(active),
                                        path: active.path,
                                        side: active.side,
                                        range,
                                    })
                                }
                            />
                        ) : (
                            <DiffDocument
                                documents={documents}
                                path={active.path}
                                highlight={highlight}
                                target={target}
                                selection={selection}
                                onSelect={(side, range) =>
                                    select({
                                        documentKey: documentKey(active),
                                        path: active.path,
                                        side,
                                        range,
                                    })
                                }
                            />
                        )}
                    </Suspense>
                ) : (
                    <Empty className="flex-1">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <CodeBracketIcon aria-hidden="true" />
                            </EmptyMedia>
                            <EmptyTitle>
                                <h2>Nothing open yet</h2>
                            </EmptyTitle>
                            <EmptyDescription>
                                Open a file from the list, or ask the reviewer
                                to show you something.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
                {state.selection && (
                    <div
                        role="status"
                        className="flex shrink-0 items-center justify-between gap-3 border-t px-4 py-2 text-sm"
                    >
                        <span className="min-w-0 truncate">
                            Selected {describeRange(state.selection.range)} of{" "}
                            {state.selection.path}
                            {state.selection.side === "before" &&
                                " (before the changes)"}
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            onPress={() => select(null)}
                        >
                            Clear
                        </Button>
                    </div>
                )}
            </div>
        </section>
    );
};

export { ReviewViewer };
