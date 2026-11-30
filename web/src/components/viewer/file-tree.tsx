"use client";

import { useState } from "react";

import { FileTreeFolder } from "@/components/viewer/file-tree-folder";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";

// The repository at the review's pinned revision, one folder at a time. The
// open folders are kept here, so they stay open while the sidebar switches
// between files and changes.
const FileTree = ({
    reads,
    activePath,
    onOpenFile,
}: {
    reads: ReviewReads;
    activePath?: string;
    onOpenFile: (path: string) => void;
}) => {
    const [openFolders, setOpenFolders] = useState<ReadonlySet<string>>(
        new Set(),
    );
    const toggle = (path: string) =>
        setOpenFolders((open) =>
            open.has(path)
                ? new Set([...open].filter((item) => item !== path))
                : new Set([...open, path]),
        );

    return (
        <nav aria-label="Files" className="py-2">
            <FileTreeFolder
                reads={reads}
                path=""
                depth={0}
                openFolders={openFolders}
                activePath={activePath}
                onToggleFolder={toggle}
                onOpenFile={onOpenFile}
            />
        </nav>
    );
};

export { FileTree };
