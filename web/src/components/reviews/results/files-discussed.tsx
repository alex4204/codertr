import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";

import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import type { FileReference } from "@/lib/types/reviews";
import { fileName, folderPath } from "@/lib/utils/file-path";
import { describeRange } from "@/lib/utils/viewer/line-range";

// The code the reviewer showed during the call, one row each: the file name,
// then its folder and lines. Sized for a sidebar. Each row links to those
// exact lines on GitHub at the review's pinned commit.
const FilesDiscussed = ({ files }: { files: FileReference[] }) => (
    <Card size="sm">
        <CardHeader>
            <CardTitle>
                <h2>Code discussed</h2>
            </CardTitle>
            <CardDescription>
                Opens on GitHub at the reviewed commit.
            </CardDescription>
        </CardHeader>
        <CardContent>
            {files.length === 0 ? (
                <p className="text-muted-foreground">
                    The reviewer didn&apos;t show any code.
                </p>
            ) : (
                <ul className="-mx-2 space-y-1">
                    {files.map((file) => (
                        <li key={file.html_url}>
                            <a
                                href={file.html_url}
                                target="_blank"
                                rel="noreferrer"
                                title={file.path}
                                className="flex items-start gap-2 rounded-md px-2 py-1.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-mono">
                                        {fileName(file.path)}
                                    </span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                        {folderPath(file.path) || "/"} ·{" "}
                                        {describeRange({
                                            start: file.start_line,
                                            end: file.end_line,
                                        })}
                                        {file.side === "before" && ", before"}
                                    </span>
                                </span>
                                <ArrowTopRightOnSquareIcon
                                    aria-hidden="true"
                                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                                />
                                <span className="sr-only">(opens GitHub)</span>
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </CardContent>
    </Card>
);

export { FilesDiscussed };
