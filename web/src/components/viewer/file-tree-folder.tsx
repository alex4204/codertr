"use client";

import {
    ChevronRightIcon,
    DocumentIcon,
    FolderIcon,
} from "@heroicons/react/24/outline";
import { cn } from "cn";
import { Suspense, use } from "react";

import { ListButton } from "@/components/ui/list-button";
import { DocumentLoading } from "@/components/viewer/document-loading";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import type { ViewerDocuments } from "@/lib/types/viewer";
import { fileName } from "@/lib/utils/file-path";
import { revealListItem } from "@/lib/utils/scroll-into-area";
import { compareTreeEntries } from "@/lib/utils/viewer/tree-order";

// One folder's children. Suspends while it loads; open subfolders render
// the same way, one level deeper.
const FileTreeFolder = ({
    documents,
    path,
    depth,
    openFolders,
    activePath,
    onToggleFolder,
    onOpenFile,
}: {
    documents: ViewerDocuments;
    path: string;
    depth: number;
    openFolders: string[];
    activePath?: string;
    onToggleFolder: (path: string) => void;
    onOpenFile: (path: string) => void;
}) => {
    const listing = use(documents.folder(path));
    if (!listing.success)
        return <ViewerNotice>{listing.error.message}</ViewerNotice>;

    return (
        <ul>
            {listing.data.entries.toSorted(compareTreeEntries).map((entry) => {
                const isOpen = openFolders.includes(entry.path);
                const isFolder = entry.type === "dir";
                return (
                    <li key={entry.path}>
                        <ListButton
                            ref={
                                activePath === entry.path
                                    ? revealListItem
                                    : undefined
                            }
                            aria-expanded={isFolder ? isOpen : undefined}
                            isActive={activePath === entry.path}
                            style={{
                                paddingInlineStart: `${depth * 0.75 + 0.5}rem`,
                            }}
                            onPress={() =>
                                isFolder
                                    ? onToggleFolder(entry.path)
                                    : onOpenFile(entry.path)
                            }
                        >
                            <ChevronRightIcon
                                aria-hidden="true"
                                className={cn(
                                    "size-3.5 shrink-0",
                                    !isFolder && "invisible",
                                    isOpen && "rotate-90",
                                )}
                            />
                            {isFolder ? (
                                <FolderIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0"
                                />
                            ) : (
                                <DocumentIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0"
                                />
                            )}
                            <span className="truncate">
                                {fileName(entry.path)}
                            </span>
                        </ListButton>
                        {isOpen && (
                            <Suspense
                                fallback={
                                    <DocumentLoading
                                        label={`Loading ${entry.path}`}
                                    />
                                }
                            >
                                <FileTreeFolder
                                    documents={documents}
                                    path={entry.path}
                                    depth={depth + 1}
                                    openFolders={openFolders}
                                    activePath={activePath}
                                    onToggleFolder={onToggleFolder}
                                    onOpenFile={onOpenFile}
                                />
                            </Suspense>
                        )}
                    </li>
                );
            })}
            {listing.data.truncated && (
                <li>
                    <ViewerNotice>
                        This folder has more files than are listed.
                    </ViewerNotice>
                </li>
            )}
        </ul>
    );
};

export { FileTreeFolder };
