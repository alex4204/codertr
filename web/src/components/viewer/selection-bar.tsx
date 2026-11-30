"use client";

import { Button } from "@/components/ui/button/button";
import type { ViewerLines } from "@/lib/types/viewer";
import { describeRange } from "@/lib/utils/viewer/line-range";

// The user's selected lines, which the reviewer is told about during a call,
// with a way to clear them.
const SelectionBar = ({
    selection,
    onClear,
}: {
    selection: ViewerLines;
    onClear: () => void;
}) => (
    <div
        role="status"
        className="flex shrink-0 items-center justify-between gap-3 border-t px-4 py-2 text-sm"
    >
        <span className="min-w-0 truncate">
            Selected {describeRange(selection.range)} of {selection.path}
            {selection.side === "before" && " (before the changes)"}
        </span>
        <Button variant="ghost" size="sm" onPress={onClear}>
            Clear
        </Button>
    </div>
);

export { SelectionBar };
