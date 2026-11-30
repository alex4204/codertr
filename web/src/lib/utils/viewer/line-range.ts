import type { Side } from "@/lib/types/reviews";
import type { DiffRow, LineRange, ViewerDocument } from "@/lib/types/viewer";

// The key that identifies an open document: the same file on another side,
// or as a diff, is a separate tab.
const documentKey = (document: ViewerDocument) =>
    document.kind === "file"
        ? `file:${document.side}:${document.path}`
        : `diff:${document.path}`;

// A range in order, or null when it isn't a usable one-based range.
const normaliseRange = (start: number, end: number): LineRange | null =>
    Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= 1
        ? { start: Math.min(start, end), end: Math.max(start, end) }
        : null;

const inRange = (line: number | undefined, range: LineRange | undefined) =>
    line !== undefined &&
    range !== undefined &&
    line >= range.start &&
    line <= range.end;

// "line 12" or "lines 12–20".
const describeRange = ({ start, end }: LineRange) =>
    start === end ? `line ${start}` : `lines ${start}–${end}`;

// A diff row's line number on `side`, or undefined when the row isn't on it
// (an added row has no before line, a removed row no head line).
const rowLine = (row: DiffRow, side: Side) =>
    side === "head"
        ? row.kind === "added" || row.kind === "context"
            ? row.newLine
            : undefined
        : row.kind === "removed" || row.kind === "context"
          ? row.oldLine
          : undefined;

// Which side and lines a set of selected diff rows covers. Any row on the
// head side (added or context) makes it a head selection, numbered by head
// lines; only removed rows make it a before selection.
const diffSelection = (rows: DiffRow[]) => {
    const head = rows.flatMap((row) =>
        row.kind === "added" || row.kind === "context" ? [row.newLine] : [],
    );
    const before = rows.flatMap((row) =>
        row.kind === "removed" ? [row.oldLine] : [],
    );
    const [side, lines] =
        head.length > 0
            ? (["head", head] as const)
            : (["before", before] as const);
    const range =
        lines.length > 0
            ? normaliseRange(Math.min(...lines), Math.max(...lines))
            : null;
    return range ? { side, range } : null;
};

export {
    describeRange,
    diffSelection,
    documentKey,
    inRange,
    normaliseRange,
    rowLine,
};
