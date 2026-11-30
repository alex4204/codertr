import type { Side } from "@/lib/types/reviews";

// The code viewer's own shapes. Nothing here crosses a boundary, so there are
// no schemas: these are plain types for the viewer's state and rendering.

// One token of highlighted code: its text, and its colour in the light and
// dark GitHub themes. Components set both as CSS variables and pick one by
// theme, so switching themes needs no re-highlighting.
type CodeToken = { content: string; light?: string; dark?: string };

// One row of a unified diff as the viewer shows it. `oldLine` numbers the
// before side (the merge base) and `newLine` the head; a row has the numbers
// of the sides it exists on. `hunk` rows are the `@@` headers between parts.
type DiffRow =
    | { kind: "hunk"; text: string }
    | { kind: "context"; text: string; oldLine: number; newLine: number }
    | { kind: "added"; text: string; newLine: number }
    | { kind: "removed"; text: string; oldLine: number };

// One-based, inclusive.
type LineRange = { start: number; end: number };

// What a viewer tab shows: a file at the head or before revision, or a
// changed file's diff.
type ViewerDocument =
    { kind: "file"; path: string; side: Side } | { kind: "diff"; path: string };

// Lines on one side of one open document: what the reviewer highlighted, or
// what the user selected.
type ViewerLines = {
    documentKey: string;
    path: string;
    side: Side;
    range: LineRange;
};

type ViewerState = {
    documents: ViewerDocument[];
    activeKey: string | null;
    highlight: ViewerLines | null;
    selection: ViewerLines | null;
};

export {
    type CodeToken,
    type DiffRow,
    type LineRange,
    type ViewerDocument,
    type ViewerLines,
    type ViewerState,
};
