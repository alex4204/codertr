import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";

import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import type { FileReference } from "@/lib/types/reviews";
import { describeRange } from "@/lib/utils/viewer/line-range";

// The code the reviewer showed during the call, one row each, linking to
// those exact lines on GitHub at the review's pinned commit.
const FilesDiscussed = ({ files }: { files: FileReference[] }) => (
    <Card>
        <CardHeader>
            <CardTitle>
                <h2>Code discussed</h2>
            </CardTitle>
            <CardDescription>
                Links open on GitHub at the commit that was reviewed.
            </CardDescription>
        </CardHeader>
        <CardContent>
            {files.length === 0 ? (
                <p className="text-muted-foreground">
                    The reviewer didn&apos;t show any code.
                </p>
            ) : (
                <ul className="divide-y rounded-lg border">
                    {files.map((file) => (
                        <li key={file.html_url}>
                            <a
                                href={file.html_url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-3 px-3 py-2.5 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                            >
                                <span className="min-w-0 flex-1 truncate font-mono">
                                    {file.path}
                                </span>
                                <span className="shrink-0 text-muted-foreground">
                                    {describeRange({
                                        start: file.start_line,
                                        end: file.end_line,
                                    })}
                                    {file.side === "before" && ", before"}
                                </span>
                                <ArrowTopRightOnSquareIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-muted-foreground"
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
