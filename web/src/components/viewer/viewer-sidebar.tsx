"use client";

import { Suspense, useState } from "react";

import { Tabs } from "@/components/ui/tabs/tabs";
import { TabsContent } from "@/components/ui/tabs/tabs-content";
import { TabsList } from "@/components/ui/tabs/tabs-list";
import { TabsTrigger } from "@/components/ui/tabs/tabs-trigger";
import { ChangesList } from "@/components/viewer/changes-list";
import { DocumentLoading } from "@/components/viewer/document-loading";
import { FileTreeFolder } from "@/components/viewer/file-tree-folder";
import { useIsHydrated } from "@/hooks/use-is-hydrated";
import type { ReviewMode } from "@/lib/types/reviews";
import type { ViewerDocument, ViewerDocuments } from "@/lib/types/viewer";
import { toggleItem } from "@/lib/utils/toggle-item";

// The viewer's sidebar: the repository's files, and for a branch or pull
// request also its changed files, as Changes and Files tabs. A whole
// repository review has only the files, so it gets no tabs (a tab panel
// without its tab list breaks React Aria's labelling). The lists load from
// the browser, so the server renders them as loading.
const ViewerSidebar = ({
    mode,
    documents,
    active,
    onOpen,
}: {
    mode: ReviewMode;
    documents: ViewerDocuments;
    active: ViewerDocument | undefined;
    onOpen: (document: ViewerDocument) => void;
}) => {
    const [openFolders, setOpenFolders] = useState<string[]>([]);
    const isHydrated = useIsHydrated();
    const loading = <DocumentLoading label="Loading the files" />;
    const files = (
        <nav aria-label="Files" className="py-2">
            <FileTreeFolder
                documents={documents}
                path=""
                depth={0}
                openFolders={openFolders}
                activePath={active?.kind === "file" ? active.path : undefined}
                onToggleFolder={(path) =>
                    setOpenFolders((folders) => toggleItem(folders, path))
                }
                onOpenFile={(path) =>
                    onOpen({ kind: "file", path, side: "head" })
                }
            />
        </nav>
    );

    if (!isHydrated && mode === "repo") return loading;
    if (mode === "repo") return <Suspense fallback={loading}>{files}</Suspense>;

    return (
        <Tabs defaultSelectedKey="changes">
            <TabsList aria-label="Browse" className="m-2 w-[calc(100%-1rem)]">
                <TabsTrigger id="changes">Changes</TabsTrigger>
                <TabsTrigger id="files">Files</TabsTrigger>
            </TabsList>
            {isHydrated ? (
                <Suspense fallback={loading}>
                    <TabsContent id="changes">
                        <ChangesList
                            documents={documents}
                            activePath={
                                active?.kind === "diff"
                                    ? active.path
                                    : undefined
                            }
                            onOpenDiff={(path) =>
                                onOpen({ kind: "diff", path })
                            }
                        />
                    </TabsContent>
                    <TabsContent id="files">{files}</TabsContent>
                </Suspense>
            ) : (
                loading
            )}
        </Tabs>
    );
};

export { ViewerSidebar };
