"use client";

import { XMarkIcon } from "@heroicons/react/24/outline";

import { Button } from "@/components/ui/button/button";
import type { ViewerDocument } from "@/lib/types/viewer";
import { documentLabel } from "@/lib/utils/viewer/document-label";
import { documentKey } from "@/lib/utils/viewer/line-range";

// The open files and diffs, newest last, each with its own close button.
const ViewerTabs = ({
    documents,
    activeKey,
    onActivate,
    onClose,
}: {
    documents: ViewerDocument[];
    activeKey: string | null;
    onActivate: (key: string) => void;
    onClose: (key: string) => void;
}) => (
    <div
        role="toolbar"
        aria-label="Open files"
        className="flex shrink-0 gap-1 overflow-x-auto border-b px-2 py-1.5"
    >
        {documents.map((document) => {
            const key = documentKey(document);
            const name = documentLabel(document);
            return (
                <div
                    key={key}
                    data-active={key === activeKey || undefined}
                    className="flex shrink-0 items-center rounded-md data-active:bg-muted"
                >
                    <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${name}: ${document.path}${key === activeKey ? ", showing" : ""}`}
                        onPress={() => onActivate(key)}
                    >
                        {name}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Close ${name}`}
                        onPress={() => onClose(key)}
                    >
                        <XMarkIcon aria-hidden="true" />
                    </Button>
                </div>
            );
        })}
    </div>
);

export { ViewerTabs };
