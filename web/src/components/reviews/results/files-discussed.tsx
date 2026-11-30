import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";

import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import type { FileReference } from "@/lib/types/reviews";
import { describeRange } from "@/lib/utils/viewer/line-range";

// The code the reviewer showed during the call, each linking to those exact
// lines on GitHub at the review's pinned commit.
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
                <p className="text-sm text-muted-foreground">
                    The reviewer didn&apos;t show any code.
                </p>
            ) : (
                <ul className="space-y-2">
                    {files.map((file) => (
                        <li key={file.html_url}>
                            <a
                                href={file.html_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-sm text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <span className="font-mono">{file.path}</span>
                                <span className="text-muted-foreground">
                                    {describeRange({
                                        start: file.start_line,
                                        end: file.end_line,
                                    })}
                                    {file.side === "before" &&
                                        ", before the changes"}
                                </span>
                                <ArrowTopRightOnSquareIcon
                                    aria-hidden="true"
                                    className="size-4"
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
