"use client";

import {
    ChevronRightIcon,
    DocumentIcon,
    FolderIcon,
} from "@heroicons/react/24/outline";
import { cn } from "cn";

import { DocumentLoading } from "@/components/viewer/document-loading";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import { useLoaded } from "@/hooks/use-loaded";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";
import { compareTreeEntries } from "@/lib/utils/viewer/tree-order";

type FolderProps = {
    reads: ReviewReads;
    path: string;
    depth: number;
    openFolders: ReadonlySet<string>;
    activePath?: string;
    onToggleFolder: (path: string) => void;
    onOpenFile: (path: string) => void;
};

const row =
    "flex w-full cursor-pointer items-center gap-1.5 rounded-sm py-1 pe-2 text-start text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";

// One folder's children, loaded the first time it opens. Open subfolders
// render the same way, one level deeper.
const FileTreeFolder = ({ path, depth, ...props }: FolderProps) => {
    const listing = useLoaded(`tree:${path}`, () => props.reads.tree(path));
    if (!listing)
        return <DocumentLoading label={`Loading ${path || "the files"}`} />;
    if (!listing.success)
        return <ViewerNotice>{listing.error.message}</ViewerNotice>;

    const indent = { paddingInlineStart: `${depth * 0.75 + 0.5}rem` };
    return (
        <ul>
            {[...listing.data.entries].sort(compareTreeEntries).map((entry) => {
                const name = entry.path.split("/").at(-1);
                const isOpen = props.openFolders.has(entry.path);
                return entry.type === "dir" ? (
                    <li key={entry.path}>
                        <button
                            type="button"
                            aria-expanded={isOpen}
                            className={row}
                            style={indent}
                            onClick={() => props.onToggleFolder(entry.path)}
                        >
                            <ChevronRightIcon
                                aria-hidden="true"
                                className={cn(
                                    "size-3.5 shrink-0",
                                    isOpen && "rotate-90",
                                )}
                            />
                            <FolderIcon
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                            <span className="truncate">{name}</span>
                        </button>
                        {isOpen && (
                            <FileTreeFolder
                                path={entry.path}
                                depth={depth + 1}
                                {...props}
                            />
                        )}
                    </li>
                ) : (
                    <li key={entry.path}>
                        <button
                            type="button"
                            aria-current={
                                props.activePath === entry.path || undefined
                            }
                            className={cn(
                                row,
                                "aria-current:bg-muted aria-current:font-medium",
                            )}
                            style={indent}
                            onClick={() => props.onOpenFile(entry.path)}
                        >
                            <span
                                aria-hidden="true"
                                className="size-3.5 shrink-0"
                            />
                            <DocumentIcon
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                            <span className="truncate">{name}</span>
                        </button>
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
