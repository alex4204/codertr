"use client";

import { use } from "react";

import { ListButton } from "@/components/ui/list-button";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import type { ViewerDocuments } from "@/lib/types/viewer";
import { fileName } from "@/lib/utils/file-path";

// The files a branch or pull request changes, each opening its diff.
// Suspends while the list loads.
const ChangesList = ({
    documents,
    activePath,
    onOpenDiff,
}: {
    documents: ViewerDocuments;
    activePath?: string;
    onOpenDiff: (path: string) => void;
}) => {
    const listing = use(documents.changes());
    if (!listing.success)
        return <ViewerNotice>{listing.error.message}</ViewerNotice>;
    const { changes, truncated } = listing.data;

    return (
        <nav aria-label="Changed files" className="py-2">
            {truncated && (
                <ViewerNotice>
                    This comparison changes more files than are listed.
                </ViewerNotice>
            )}
            {changes.length === 0 && (
                <p className="px-4 py-2 text-sm text-muted-foreground">
                    No files changed.
                </p>
            )}
            <ul>
                {changes.map((change) => (
                    <li key={change.path}>
                        <ListButton
                            isActive={activePath === change.path}
                            className="flex-col items-start gap-0.5 px-3 py-1.5"
                            onPress={() => onOpenDiff(change.path)}
                        >
                            <span className="w-full truncate font-medium">
                                {fileName(change.path)}
                            </span>
                            <span className="w-full truncate text-xs text-muted-foreground">
                                {change.previous_path
                                    ? `${change.previous_path} → ${change.path}`
                                    : change.path}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {change.status}, +{change.additions} −
                                {change.deletions}
                            </span>
                        </ListButton>
                    </li>
                ))}
            </ul>
        </nav>
    );
};

export { ChangesList };
