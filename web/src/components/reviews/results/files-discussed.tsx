import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";

import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { Item } from "@/components/ui/item/item";
import { ItemActions } from "@/components/ui/item/item-actions";
import { ItemContent } from "@/components/ui/item/item-content";
import { ItemDescription } from "@/components/ui/item/item-description";
import { ItemGroup } from "@/components/ui/item/item-group";
import { ItemTitle } from "@/components/ui/item/item-title";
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
                <ItemGroup className="-mx-2 gap-1">
                    {files.map((file) => (
                        <div key={file.html_url} role="listitem">
                            <Item
                                size="xs"
                                className="items-start px-2 py-1.5"
                                href={file.html_url}
                                target="_blank"
                                rel="noreferrer"
                                title={file.path}
                            >
                                <ItemContent className="min-w-0">
                                    <ItemTitle className="w-full truncate font-mono font-normal">
                                        {fileName(file.path)}
                                    </ItemTitle>
                                    <ItemDescription className="truncate text-xs">
                                        {folderPath(file.path) || "/"} ·{" "}
                                        {describeRange({
                                            start: file.start_line,
                                            end: file.end_line,
                                        })}
                                        {file.side === "before" && ", before"}
                                    </ItemDescription>
                                </ItemContent>
                                <ItemActions>
                                    <ArrowTopRightOnSquareIcon
                                        aria-hidden="true"
                                        className="size-4 text-muted-foreground"
                                    />
                                    <span className="sr-only">
                                        (opens in a new tab)
                                    </span>
                                </ItemActions>
                            </Item>
                        </div>
                    ))}
                </ItemGroup>
            )}
        </CardContent>
    </Card>
);

export { FilesDiscussed };
