"use client";

import { CodeBracketIcon } from "@heroicons/react/24/outline";

import { Empty } from "@/components/ui/empty/empty";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";
import { Tabs } from "@/components/ui/tabs/tabs";
import { TabsContent } from "@/components/ui/tabs/tabs-content";
import { TabsList } from "@/components/ui/tabs/tabs-list";
import { TabsTrigger } from "@/components/ui/tabs/tabs-trigger";
import { ChangesList } from "@/components/viewer/changes-list";
import { DiffDocument } from "@/components/viewer/diff-document";
import { FileDocument } from "@/components/viewer/file-document";
import { FileTree } from "@/components/viewer/file-tree";
import { SelectionBar } from "@/components/viewer/selection-bar";
import { ViewerTabs } from "@/components/viewer/viewer-tabs";
import type { Viewer } from "@/hooks/use-viewer";
import type { ReviewMode } from "@/lib/types/reviews";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";
import { documentKey } from "@/lib/utils/viewer/line-range";

// The code viewer: the repository's files (and, for a branch or pull request,
// its changed files) beside tabs of open files and diffs. The user and the
// reviewer's tools drive the same `viewer` state, so whatever the reviewer
// shows opens here.
const ReviewViewer = ({
    mode,
    viewer,
    reads,
}: {
    mode: ReviewMode;
    viewer: Viewer;
    reads: ReviewReads;
}) => {
    const { state, open, activate, close, select } = viewer;
    const active = state.documents.find(
        (document) => documentKey(document) === state.activeKey,
    );
    const linesHere = (lines: typeof state.highlight) =>
        lines && lines.documentKey === state.activeKey ? lines : undefined;
    const highlight = linesHere(state.highlight);
    const selection = linesHere(state.selection);
    const comparison = mode !== "repo";

    return (
        <section
            aria-label="Code"
            className="flex h-full min-h-0 overflow-hidden rounded-xl border bg-card"
        >
            <aside className="hidden w-64 shrink-0 overflow-y-auto border-e md:block">
                <Tabs defaultSelectedKey={comparison ? "changes" : "files"}>
                    {comparison && (
                        <TabsList
                            aria-label="Browse"
                            className="m-2 w-[calc(100%-1rem)]"
                        >
                            <TabsTrigger id="changes">Changes</TabsTrigger>
                            <TabsTrigger id="files">Files</TabsTrigger>
                        </TabsList>
                    )}
                    <TabsContent id="changes">
                        <ChangesList
                            reads={reads}
                            activePath={
                                active?.kind === "diff"
                                    ? active.path
                                    : undefined
                            }
                            onOpenDiff={(path) => open({ kind: "diff", path })}
                        />
                    </TabsContent>
                    <TabsContent id="files">
                        <FileTree
                            reads={reads}
                            activePath={
                                active?.kind === "file"
                                    ? active.path
                                    : undefined
                            }
                            onOpenFile={(path) =>
                                open({ kind: "file", path, side: "head" })
                            }
                        />
                    </TabsContent>
                </Tabs>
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
                {active?.kind === "file" ? (
                    <FileDocument
                        key={state.activeKey}
                        reads={reads}
                        path={active.path}
                        side={active.side}
                        highlight={highlight?.range}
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
                ) : active?.kind === "diff" ? (
                    <DiffDocument
                        key={state.activeKey}
                        reads={reads}
                        path={active.path}
                        highlight={highlight}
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
                    <SelectionBar
                        selection={state.selection}
                        onClear={() => select(null)}
                    />
                )}
            </div>
        </section>
    );
};

export { ReviewViewer };
