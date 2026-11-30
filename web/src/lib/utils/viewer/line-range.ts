import type { LineRange, ViewerDocument } from "@/lib/types/viewer";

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

export { describeRange, documentKey, inRange, normaliseRange };
