"use client";

import { cn } from "cn";

import { DocumentLoading } from "@/components/viewer/document-loading";
import { ViewerNotice } from "@/components/viewer/viewer-notice";
import { useLoaded } from "@/hooks/use-loaded";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";

// The files a branch or pull request changes, each opening its diff.
const ChangesList = ({
    reads,
    activePath,
    onOpenDiff,
}: {
    reads: ReviewReads;
    activePath?: string;
    onOpenDiff: (path: string) => void;
}) => {
    const changes = useLoaded("changes", () => reads.changes());
    if (!changes) return <DocumentLoading label="Loading the changed files" />;
    if (!changes.success)
        return <ViewerNotice>{changes.error.message}</ViewerNotice>;

    return (
        <nav aria-label="Changed files" className="py-2">
            {changes.data.truncated && (
                <ViewerNotice>
                    This comparison changes more files than are listed.
                </ViewerNotice>
            )}
            {changes.data.changes.length === 0 ? (
                <p className="px-4 py-2 text-sm text-muted-foreground">
                    No files changed.
                </p>
            ) : (
                <ul>
                    {changes.data.changes.map((change) => (
                        <li key={change.path}>
                            <button
                                type="button"
                                aria-current={
                                    activePath === change.path || undefined
                                }
                                className={cn(
                                    "flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-sm px-3 py-1.5 text-start text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-current:bg-muted",
                                )}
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
            )}
        </nav>
    );
};

export { ChangesList };
