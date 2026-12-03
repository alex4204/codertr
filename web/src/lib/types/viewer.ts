import type { FileDiff, ReviewFile, Side } from "@/lib/types/reviews";
import type { viewerDocuments } from "@/lib/utils/viewer/viewer-documents";
import type { viewerActions } from "@/lib/utils/viewer/viewer-state";

// The code viewer's own shapes. Nothing here crosses a boundary, so there are
// no schemas.

// One token of highlighted code, with its light and dark theme colours.
type CodeToken = { content: string; light?: string; dark?: string };

// One row of a unified diff. `oldLine` numbers the before side (the merge
// base) and `newLine` the head; `hunk` rows are the `@@` headers.
type DiffRow =
    | { kind: "hunk"; text: string }
    | { kind: "context"; text: string; oldLine: number; newLine: number }
    | { kind: "added"; text: string; newLine: number }
    | { kind: "removed"; text: string; oldLine: number };

// One-based, inclusive.
type LineRange = { start: number; end: number };

// What a viewer tab shows: a file on one side, or a changed file's diff.
type ViewerDocument =
    { kind: "file"; path: string; side: Side } | { kind: "diff"; path: string };

// Lines on one side of an open document: the reviewer's highlight, the lines
// it read, or the user's selection.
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
    // Where the open document scrolls to: the latest highlight, or lines the
    // reviewer read (scrolled to, not highlighted).
    reveal: ViewerLines | null;
    selection: ViewerLines | null;
};

type ViewerAction =
    | {
          type: "open";
          document: ViewerDocument;
          highlight?: ViewerLines;
          reveal?: ViewerLines;
      }
    | { type: "activate"; key: string }
    | { type: "close"; key: string }
    | { type: "select"; selection: ViewerLines | null };

// The viewer's state with the actions that change it (hooks/use-viewer.ts).
type Viewer = { state: ViewerState } & ReturnType<typeof viewerActions>;

// The viewer's documents, read and highlighted once per room.
type ViewerDocuments = ReturnType<typeof viewerDocuments>;

// A file or diff read and highlighted for the viewer, or why it couldn't be.
type Unavailable = { ok: false; message: string };

type HighlightedFile =
    { ok: true; file: ReviewFile; lines: CodeToken[][] } | Unavailable;

type HighlightedDiff =
    | {
          ok: true;
          status: FileDiff["patch_status"];
          rows: DiffRow[];
          tokens: CodeToken[][];
      }
    | Unavailable;

export {
    type CodeToken,
    type DiffRow,
    type HighlightedDiff,
    type HighlightedFile,
    type LineRange,
    type Viewer,
    type ViewerAction,
    type ViewerDocument,
    type ViewerDocuments,
    type ViewerLines,
    type ViewerState,
};
