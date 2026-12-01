"use client";

import { use } from "react";

import { ViewerNotice } from "@/components/viewer/viewer-notice";
import type { ViewerDocuments } from "@/lib/types/viewer";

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
                        {/* eslint-disable-next-line no-restricted-syntax -- rows until the viewer gets a React Aria list or tree component */}
                        <button
                            type="button"
                            aria-current={
                                activePath === change.path || undefined
                            }
                            className="flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-sm px-3 py-1.5 text-start text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-current:bg-muted"
                            onClick={() => onOpenDiff(change.path)}
                        >
                            <span className="w-full truncate font-medium">
                                {change.path.split("/").at(-1)}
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
                        </button>
                    </li>
                ))}
            </ul>
        </nav>
    );
};

export { ChangesList };
